<?php

namespace App\Services\Chat;

use App\Models\Product;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class ChatProductCatalogService
{
    private const MAX_RESULTS = 4;
    private const MAX_CONTEXT_CHARS = 2500;
    private const CANDIDATE_LIMIT = 100;

    private const PRIVACY_KEYWORDS = [
        'doanh thu',
        'gia nhap',
        'gia von',
        'loi nhuan',
        'bang luong',
        'mat khau',
        'password',
        'api key',
        'cccd',
        'cmnd',
        'so tai khoan',
        'noi bo',
    ];

    private const POLICY_KEYWORDS = [
        'chinh sach',
        'bao hanh',
        'doi tra',
        'van chuyen',
        'giao hang',
        'phi ship',
        'thanh toan',
        'hoan tien',
        'bao mat',
        'gio mo cua',
        'dia chi',
        'cang cuoc',
    ];

    private const SHOPPING_INTENT_KEYWORDS = [
        'tu van',
        'goi y',
        'mua',
        'nen chon',
        'san pham',
        'gia',
        'trieu',
        'duoi',
        'tam',
        'khoang',
        'noi bat',
        'ban chay',
        'con hang',
        'so sanh',
        'gioi thieu',
        'recommend',
    ];

    private const CATEGORY_KEYWORDS = [
        'vot' => ['vot', 'racket'],
        'giay' => ['giay', 'shoe', 'shoes'],
        'qua-cau' => ['ong cau', 'qua cau', 'cau long vu', 'shuttlecock'],
        'balo' => ['balo', 'bao vot', 'tui vot', 'tui cau long', 'bag'],
        'phu-kien' => ['phu kien', 'cuoc', 'quan can', 'bang co tay', 'vo cau long'],
    ];

    private const PLAYSTYLE_SPEC_KEYWORDS = [
        'tan cong', 'thien cong', 'smash', 'phan tat', 'toc do', 'danh doi',
        'cong thu', 'toan dien', 'kiem soat', 'nang dau', 'nhe dau', 'can bang',
        '3u', '4u', '5u', 'g5', 'g4', 'size', 'cung', 'sieu cung', 'deo',
        'em chan', 'chong truot', 'cushion',
    ];

    private const KNOWN_BRANDS = ['yonex', 'victor', 'li-ning', 'lining', 'mizuno', 'kumpoo', 'apacs', 'felet'];

    private const STOP_WORDS = [
        'toi', 'minh', 'em', 'anh', 'chi', 'ban', 'shop', 'cho', 'voi', 'cua', 'cac', 'nhung',
        'mot', 'nay', 'kia', 'nao', 'nhe', 'nhi', 'hay', 'hoac', 'nhung', 'nhu', 'the', 'la',
        'co', 'khong', 'duoc', 'muon', 'can', 'tim', 'hoi', 'xem', 'thu', 'loai', 'mau', 'dong',
        'va', 'o', 'tai', 'tu', 'den', 'duoi', 'tren', 'tam', 'khoang', 'trieu', 'nghin', 'ngan',
        'gia', 'tien', 'tu', 'van', 'goi', 'y', 'nen', 'chon', 'mua', 'cau', 'long', 'phu', 'hop',
    ];

    /**
     * Tìm sản phẩm thực tế đang bán trong MySQL phù hợp với câu hỏi khách hàng.
     *
     * @return array{products: array<int, array<string, mixed>>, product_context: ?string}
     */
    public function findRelevantProducts(string $query): array
    {
        $normalized = $this->normalizeText($query);
        if ($normalized === '' || $this->containsAny($normalized, self::PRIVACY_KEYWORDS)) {
            return ['products' => [], 'product_context' => null];
        }

        $budget = $this->extractBudget($normalized);
        $hasShoppingIntent = $budget !== null || $this->containsAny($normalized, self::SHOPPING_INTENT_KEYWORDS);
        $isPolicyOnly = $this->containsAny($normalized, self::POLICY_KEYWORDS) && ! $hasShoppingIntent;

        if ($isPolicyOnly) {
            return ['products' => [], 'product_context' => null];
        }

        $candidates = Product::query()
            ->where('status', 'active')
            ->with([
                'brand:id,name,slug',
                'category:id,name,slug',
                'variants' => fn ($q) => $q
                    ->where('is_active', true)
                    ->select(['id', 'product_id', 'variant_name', 'weight_grip', 'size', 'color', 'price', 'stock_quantity']),
            ])
            ->limit(self::CANDIDATE_LIMIT)
            ->get();

        if ($candidates->isEmpty()) {
            return ['products' => [], 'product_context' => null];
        }

        $hasDomainKeyword = $this->hasDomainMatch($normalized, $candidates);
        if (! $hasShoppingIntent && ! $hasDomainKeyword) {
            return ['products' => [], 'product_context' => null];
        }

        $queryTokens = $this->extractTokens($normalized);
        $matchedCategories = $this->detectCategories($normalized);
        $matchedBrands = $this->detectBrands($normalized, $candidates);

        $scored = $candidates->map(function (Product $product) use (
            $normalized,
            $queryTokens,
            $matchedCategories,
            $matchedBrands,
            $budget
        ) {
            $score = $this->scoreProduct(
                $product,
                $normalized,
                $queryTokens,
                $matchedCategories,
                $matchedBrands,
                $budget
            );

            return ['product' => $product, 'score' => $score];
        });

        $positiveMatches = $scored
            ->filter(fn (array $entry) => $entry['score'] > 0)
            ->sortByDesc('score')
            ->values();

        if ($positiveMatches->isNotEmpty()) {
            $selected = $positiveMatches
                ->take(self::MAX_RESULTS)
                ->pluck('product');
        } elseif ($hasShoppingIntent) {
            $selected = $candidates
                ->sortByDesc(fn (Product $p) => ($p->stock_quantity > 0 ? 10 : 0) + ($p->is_featured ? 5 : 0))
                ->take(self::MAX_RESULTS)
                ->values();
        } else {
            return ['products' => [], 'product_context' => null];
        }

        $products = $selected->map(fn (Product $p) => $this->formatProduct($p))->values()->all();
        $productContext = $this->buildProductContext($selected);

        return [
            'products' => $products,
            'product_context' => $productContext,
        ];
    }

    private function scoreProduct(
        Product $product,
        string $normalizedQuery,
        array $queryTokens,
        array $matchedCategories,
        array $matchedBrands,
        ?array $budget
    ): int {
        $score = 0;

        $nameNorm = $this->normalizeText($product->name ?? '');
        $skuNorm = $this->normalizeText($product->sku ?? '');
        $descNorm = $this->normalizeText($product->description ?? '');
        $brandNameNorm = $this->normalizeText($product->brand?->name ?? '');
        $brandSlugNorm = $this->normalizeText($product->brand?->slug ?? '');
        $catNameNorm = $this->normalizeText($product->category?->name ?? '');
        $catSlugNorm = $this->normalizeText($product->category?->slug ?? '');
        $specNorm = $this->normalizeText($this->flattenSpecifications($product->specifications));
        $fullText = "{$nameNorm} {$skuNorm} {$descNorm} {$brandNameNorm} {$catNameNorm} {$specNorm}";

        // Khớp danh mục
        if ($matchedCategories !== []) {
            $catMatched = false;
            foreach ($matchedCategories as $catKey) {
                $catAliases = self::CATEGORY_KEYWORDS[$catKey] ?? [];
                foreach ($catAliases as $alias) {
                    if (str_contains($catNameNorm, $alias) || str_contains($catSlugNorm, $alias)) {
                        $catMatched = true;
                        break 2;
                    }
                }
            }
            if ($catMatched) {
                $score += 25;
            }
        }

        // Khớp thương hiệu
        if ($matchedBrands !== []) {
            $brandMatched = false;
            foreach ($matchedBrands as $brandToken) {
                if (
                    ($brandNameNorm !== '' && str_contains($brandNameNorm, $brandToken))
                    || ($brandSlugNorm !== '' && str_contains($brandSlugNorm, $brandToken))
                    || str_contains($nameNorm, $brandToken)
                ) {
                    $brandMatched = true;
                    break;
                }
            }
            if ($brandMatched) {
                $score += 30;
            }
        }

        // Khớp từ khóa lối đánh & thông số kỹ thuật
        foreach (self::PLAYSTYLE_SPEC_KEYWORDS as $kw) {
            if ($this->containsWordOrPhrase($normalizedQuery, $kw) && str_contains($fullText, $kw)) {
                $score += 18;
            }
        }

        // Khớp từng từ khóa cụ thể (tên dòng vợt, mã SKU...)
        foreach ($queryTokens as $token) {
            if (strlen($token) < 2) {
                continue;
            }
            if (str_contains($nameNorm, $token) || str_contains($skuNorm, $token)) {
                $score += 12;
            } elseif (str_contains($specNorm, $token)) {
                $score += 8;
            } elseif (str_contains($descNorm, $token)) {
                $score += 4;
            }
        }

        // Phù hợp ngân sách (nếu người dùng có nêu mức giá)
        $effectivePrice = $this->effectivePrice($product);
        if ($budget !== null) {
            $inRange = true;
            if ($budget['min'] !== null && $effectivePrice < $budget['min']) {
                $inRange = false;
            }
            if ($budget['max'] !== null && $effectivePrice > $budget['max']) {
                $inRange = false;
            }
            if ($inRange && $score > 0) {
                $score += 20;
            } elseif ($inRange) {
                $score += 10;
            } elseif ($score > 0) {
                $score -= 12;
            }
        }

        // Chỉ cộng điểm tồn kho / nổi bật khi đã có khớp liên quan
        if ($score > 0) {
            if ($product->stock_quantity > 0) {
                $score += 6;
            }
            if ($product->is_featured) {
                $score += 3;
            }
        }

        return max(0, $score);
    }

    private function hasDomainMatch(string $normalized, Collection $candidates): bool
    {
        if ($this->detectCategories($normalized) !== []) {
            return true;
        }
        if ($this->detectBrands($normalized, $candidates) !== []) {
            return true;
        }
        foreach (self::PLAYSTYLE_SPEC_KEYWORDS as $kw) {
            if ($this->containsWordOrPhrase($normalized, $kw)) {
                return true;
            }
        }
        foreach ($candidates as $product) {
            $skuNorm = $this->normalizeText($product->sku ?? '');
            if ($skuNorm !== '' && strlen($skuNorm) >= 4 && str_contains($normalized, $skuNorm)) {
                return true;
            }
            $nameTokens = $this->extractTokens($this->normalizeText($product->name ?? ''));
            foreach ($nameTokens as $token) {
                if (strlen($token) >= 4 && $this->containsWordOrPhrase($normalized, $token)) {
                    return true;
                }
            }
        }

        return false;
    }

    private function detectCategories(string $normalized): array
    {
        $matched = [];
        foreach (self::CATEGORY_KEYWORDS as $catKey => $aliases) {
            foreach ($aliases as $alias) {
                if ($this->containsWordOrPhrase($normalized, $alias)) {
                    $matched[] = $catKey;
                    break;
                }
            }
        }

        return $matched;
    }

    private function detectBrands(string $normalized, Collection $candidates): array
    {
        $brandNames = collect(self::KNOWN_BRANDS);
        foreach ($candidates as $product) {
            if ($product->brand?->name) {
                $brandNames->push($this->normalizeText($product->brand->name));
            }
            if ($product->brand?->slug) {
                $brandNames->push($this->normalizeText($product->brand->slug));
            }
        }

        $compactQuery = str_replace(['-', ' '], '', $normalized);
        $matched = [];
        foreach ($brandNames->unique()->filter() as $brand) {
            $compactBrand = str_replace(['-', ' '], '', $brand);
            if (
                $this->containsWordOrPhrase($normalized, $brand)
                || (strlen($compactBrand) >= 4 && str_contains($compactQuery, $compactBrand))
            ) {
                $matched[] = $brand === 'lining' ? 'li-ning' : $brand;
            }
        }

        return array_values(array_unique($matched));
    }

    /**
     * @return array{min: ?float, max: ?float}|null
     */
    private function extractBudget(string $normalized): ?array
    {
        // Khoảng: "tu 2 den 4 trieu" hoặc "2 - 4 tr"
        if (preg_match('/(?:tu\s+)?(\d+(?:[.,]\d+)?)\s*(?:den|-|~)\s*(\d+(?:[.,]\d+)?)\s*(trieu|tr|m|k|nghin|ngan)\b/', $normalized, $m)) {
            $unit = $this->unitMultiplier($m[3]);
            $min = $this->parseNumber($m[1]) * $unit;
            $max = $this->parseNumber($m[2]) * $unit;
            if ($min > $max) {
                [$min, $max] = [$max, $min];
            }

            return ['min' => $min, 'max' => $max];
        }

        // Dạng "3tr5" -> 3.5 triệu
        if (preg_match('/(?:duoi|khong qua|toi da|tam|khoang|<=?)?\s*(\d+)tr(\d)\b/', $normalized, $m)) {
            $val = ((float) $m[1] + ((float) $m[2] / 10)) * 1_000_000;
            if (preg_match('/duoi|khong qua|toi da|<=?/', $m[0])) {
                return ['min' => null, 'max' => $val];
            }

            return ['min' => $val * 0.8, 'max' => $val * 1.2];
        }

        // Cận trên: "duoi 4.5 trieu", "khong qua 900k"
        if (preg_match('/(?:duoi|khong qua|toi da|<=?)\s*(\d+(?:[.,]\d+)?)\s*(trieu|tr|m|k|nghin|ngan)\b/', $normalized, $m)) {
            $max = $this->parseNumber($m[1]) * $this->unitMultiplier($m[2]);

            return ['min' => null, 'max' => $max];
        }

        // Cận dưới: "tren 2 trieu", "tu 3 trieu"
        if (preg_match('/(?:tren|hon|tu|>=?)\s*(\d+(?:[.,]\d+)?)\s*(trieu|tr|m|k|nghin|ngan)\b/', $normalized, $m)) {
            $min = $this->parseNumber($m[1]) * $this->unitMultiplier($m[2]);

            return ['min' => $min, 'max' => null];
        }

        // Xấp xỉ: "tam 3 trieu", "khoang 900k"
        if (preg_match('/(?:tam|khoang|~)?\s*(\d+(?:[.,]\d+)?)\s*(trieu|tr|m|k|nghin|ngan)\b/', $normalized, $m)) {
            $val = $this->parseNumber($m[1]) * $this->unitMultiplier($m[2]);

            return ['min' => $val * 0.8, 'max' => $val * 1.2];
        }

        return null;
    }

    private function formatProduct(Product $product): array
    {
        $basePrice = (float) $product->base_price;
        $salePrice = $product->sale_price !== null ? (float) $product->sale_price : null;

        return [
            'id' => $product->id,
            'name' => $product->name,
            'slug' => $product->slug,
            'sku' => $product->sku,
            'brand' => $product->brand?->name,
            'category' => $product->category?->name,
            'base_price' => $basePrice,
            'sale_price' => $salePrice,
            'effective_price' => $this->effectivePrice($product),
            'stock_quantity' => (int) $product->stock_quantity,
            'thumbnail' => $product->thumbnail,
            'specifications' => $product->specifications ?? [],
            'url' => "/products/{$product->id}",
        ];
    }

    private function buildProductContext(Collection $products): ?string
    {
        if ($products->isEmpty()) {
            return null;
        }

        $lines = [];
        foreach ($products as $product) {
            $effective = $this->formatVnd($this->effectivePrice($product));
            $priceText = $effective;
            if ($product->sale_price !== null && (float) $product->sale_price < (float) $product->base_price) {
                $priceText .= ' (giá gốc: '.$this->formatVnd((float) $product->base_price).')';
            }

            $stockText = $product->stock_quantity > 0
                ? "Còn hàng ({$product->stock_quantity})"
                : 'Tạm hết hàng';

            $specParts = [];
            if (is_array($product->specifications)) {
                foreach ($product->specifications as $k => $v) {
                    if (is_scalar($v) && trim((string) $v) !== '') {
                        $specParts[] = "{$k}: {$v}";
                    }
                }
            }

            $variantParts = [];
            foreach ($product->variants->take(3) as $variant) {
                $label = $variant->variant_name ?: ($variant->weight_grip ?: $variant->size ?: $variant->color);
                if ($label) {
                    $variantParts[] = "{$label} (tồn: {$variant->stock_quantity})";
                }
            }

            $entry = "- [ID: {$product->id}] {$product->name}"
                .' | Hãng: '.($product->brand?->name ?? 'Chưa rõ')
                .' | Danh mục: '.($product->category?->name ?? 'Chưa rõ')
                ." | Giá: {$priceText}"
                ." | {$stockText}";

            if ($specParts !== []) {
                $entry .= ' | Thông số: '.implode(', ', array_slice($specParts, 0, 6));
            }
            if ($variantParts !== []) {
                $entry .= ' | Biến thể: '.implode('; ', $variantParts);
            }

            $lines[] = $entry;
        }

        return Str::limit(implode("\n", $lines), self::MAX_CONTEXT_CHARS, '...');
    }

    private function effectivePrice(Product $product): float
    {
        if ($product->sale_price !== null && (float) $product->sale_price > 0) {
            return (float) $product->sale_price;
        }

        return (float) $product->base_price;
    }

    private function flattenSpecifications(mixed $specifications): string
    {
        if (! is_array($specifications)) {
            return '';
        }

        $parts = [];
        foreach ($specifications as $key => $value) {
            if (is_scalar($value)) {
                $parts[] = "{$key} {$value}";
            }
        }

        return implode(' ', $parts);
    }

    private function normalizeText(string $text): string
    {
        $lower = mb_strtolower(trim($text), 'UTF-8');
        $noD = str_replace(['đ', 'Đ'], 'd', $lower);
        $ascii = Str::ascii($noD);
        $clean = preg_replace('/[^a-z0-9.,\-~<>=+\s]/', ' ', $ascii) ?? $ascii;

        return trim(preg_replace('/\s+/', ' ', $clean) ?? $clean);
    }

    private function extractTokens(string $normalized): array
    {
        $raw = preg_split('/[\s,]+/', $normalized) ?: [];
        $tokens = [];
        foreach ($raw as $token) {
            $t = trim($token, '.-~<>=');
            if ($t === '' || strlen($t) < 2 || in_array($t, self::STOP_WORDS, true)) {
                continue;
            }
            $tokens[] = $t;
        }

        return array_values(array_unique($tokens));
    }

    private function containsAny(string $normalized, array $keywords): bool
    {
        foreach ($keywords as $kw) {
            if ($this->containsWordOrPhrase($normalized, $kw)) {
                return true;
            }
        }

        return false;
    }

    private function containsWordOrPhrase(string $haystack, string $needle): bool
    {
        if ($needle === '') {
            return false;
        }

        return preg_match('/(?<![a-z0-9])'.preg_quote($needle, '/').'(?![a-z0-9])/', $haystack) === 1;
    }

    private function parseNumber(string $raw): float
    {
        return (float) str_replace(',', '.', $raw);
    }

    private function unitMultiplier(string $unit): float
    {
        return in_array($unit, ['k', 'nghin', 'ngan'], true) ? 1_000.0 : 1_000_000.0;
    }

    private function formatVnd(float $amount): string
    {
        return number_format($amount, 0, ',', '.').' VNĐ';
    }
}
