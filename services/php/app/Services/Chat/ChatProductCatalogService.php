<?php

namespace App\Services\Chat;

use App\Models\Category;
use App\Models\Product;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class ChatProductCatalogService
{
    private const MAX_RESULTS = 4;
    private const MAX_CONTEXT_CHARS = 2500;
    private const MAX_GROUPED_CONTEXT_CHARS = 4500;
    private const MAX_ITEMS_PER_GROUP_CONTEXT = 4;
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
        'balo' => ['balo', 'ba lo', 'bao vot', 'tui vot', 'tui cau long', 'bag'],
        'phu-kien' => ['phu kien', 'cuoc', 'quan can', 'bang co tay', 'vo cau long'],
    ];

    private const SPECIFIC_ACCESSORY_KEYWORDS = [
        'cuoc', 'quan can', 'bang co tay', 'vo cau long',
    ];

    private const HIGH_TIER_KEYWORDS = [
        'cao cap', 'dat nhat', 'xin nhat', 'hang dau', 'flagship', 'pro', 'chuyen nghiep', 'cao nhat',
    ];

    private const LOW_TIER_KEYWORDS = [
        're', 'binh dan', 'trung binh', 'tam trung', 'gia mem', 'tiet kiem', 'pho thong', 'thap nhat',
    ];

    private const WORD_NUMBERS = [
        'mot' => 1,
        'hai' => 2,
        'ba' => 3,
        'bon' => 4,
        'nam' => 5,
        'sau' => 6,
    ];

    private const GENERIC_PRODUCT_PREFIXES = [
        'vot cau long',
        'giay cau long',
        'ong cau long',
        'qua cau long',
        'balo cau long',
        'bao vot cau long',
        'bao vot',
        'combo 10 bo cuoc dan vot',
        'combo cuoc dan vot',
        'cuoc dan vot',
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
     * @return array{products: array<int, array<string, mixed>>, product_context: ?string, requested_limit: ?int, matched_categories: array<int, string>}
     */
    public function findRelevantProducts(string $query): array
    {
        $normalized = $this->normalizeText($query);
        $requestedLimit = $this->extractRequestedLimit($normalized);

        if ($normalized === '' || $this->containsAny($normalized, self::PRIVACY_KEYWORDS)) {
            return [
                'products' => [],
                'product_context' => null,
                'requested_limit' => $requestedLimit,
                'matched_categories' => [],
            ];
        }

        $budget = $this->extractBudget($normalized);
        $hasShoppingIntent = $budget !== null
            || $requestedLimit !== null
            || $this->containsAny($normalized, self::SHOPPING_INTENT_KEYWORDS);
        $isPolicyOnly = $this->containsAny($normalized, self::POLICY_KEYWORDS) && ! $hasShoppingIntent;

        if ($isPolicyOnly) {
            return [
                'products' => [],
                'product_context' => null,
                'requested_limit' => $requestedLimit,
                'matched_categories' => [],
            ];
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

        $activeCategories = Category::query()
            ->where('is_active', true)
            ->orderBy('id')
            ->get(['id', 'name', 'slug']);

        $categoryMatches = $this->detectCategoriesWithPositions($normalized);
        $matchedCategories = array_column($categoryMatches, 'key');

        $hasDomainKeyword = $matchedCategories !== [] || ($candidates->isNotEmpty() && $this->hasDomainMatch($normalized, $candidates));
        if (! $hasShoppingIntent && ! $hasDomainKeyword) {
            return [
                'products' => [],
                'product_context' => null,
                'requested_limit' => $requestedLimit,
                'matched_categories' => [],
            ];
        }

        // Luồng đa nhóm danh mục (hoặc 1 nhóm cụ thể đang hết sạch hàng trong DB)
        if ($matchedCategories !== []) {
            $singleEmptyCategory = count($matchedCategories) === 1
                && $this->filterProductsByCategoryKey($candidates, $matchedCategories[0])->isEmpty();

            if (count($matchedCategories) >= 2 || $singleEmptyCategory) {
                return $this->buildGroupedCatalogResponse(
                    $normalized,
                    $categoryMatches,
                    $candidates,
                    $activeCategories,
                    $requestedLimit
                );
            }
        }

        if ($candidates->isEmpty()) {
            return [
                'products' => [],
                'product_context' => null,
                'requested_limit' => $requestedLimit,
                'matched_categories' => $matchedCategories,
            ];
        }

        $queryTokens = $this->extractTokens($normalized);
        $matchedBrands = $this->detectBrands($normalized, $candidates);
        $priceSort = $this->detectPriceSort($normalized);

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

        $positiveMatches = $scored->filter(fn (array $entry) => $entry['score'] > 0);
        if ($matchedCategories !== [] && count($matchedCategories) === 1) {
            $catOnly = $positiveMatches->filter(
                fn (array $entry) => $this->productMatchesCategoryKey($entry['product'], $matchedCategories[0])
            );
            if ($catOnly->isNotEmpty()) {
                $positiveMatches = $catOnly;
            }
        }

        if ($positiveMatches->isNotEmpty()) {
            $selected = $this->sortScoredEntries($positiveMatches, $priceSort)
                ->take(max(self::MAX_RESULTS, $requestedLimit ?? 0))
                ->pluck('product')
                ->values();
        } elseif ($hasShoppingIntent) {
            $selected = $this->sortProductsByPreference($candidates, $priceSort)
                ->take(max(self::MAX_RESULTS, $requestedLimit ?? 0))
                ->values();
        } else {
            return [
                'products' => [],
                'product_context' => null,
                'requested_limit' => $requestedLimit,
                'matched_categories' => $matchedCategories,
            ];
        }

        $products = $selected->map(fn (Product $p) => $this->formatProduct($p))->values()->all();
        $productContext = $this->buildProductContext($selected, self::MAX_CONTEXT_CHARS);
        if ($productContext !== null && $requestedLimit !== null) {
            $productContext = "YÊU CẦU SỐ LƯỢNG TỪ KHÁCH: Chọn đúng {$requestedLimit} sản phẩm phù hợp nhất (nếu kho có ít hơn thì nêu đủ số mẫu đang có).\n{$productContext}";
        }

        return [
            'products' => $products,
            'product_context' => $productContext,
            'requested_limit' => $requestedLimit,
            'matched_categories' => $matchedCategories,
        ];
    }

    /**
     * Lấy danh sách gọn các sản phẩm đang bán còn hàng để gửi kèm khi khách gửi ảnh (trước khi Vision nhận diện).
     *
     * @return array{products: array<int, array<string, mixed>>, product_context: ?string}
     */
    public function getCatalogSnapshotForVision(int $limit = 12): array
    {
        $candidates = Product::query()
            ->where('status', 'active')
            ->with([
                'brand:id,name,slug',
                'category:id,name,slug',
                'variants' => fn ($q) => $q
                    ->where('is_active', true)
                    ->select(['id', 'product_id', 'variant_name', 'weight_grip', 'size', 'color', 'price', 'stock_quantity']),
            ])
            ->orderByDesc('is_featured')
            ->orderByDesc('stock_quantity')
            ->limit($limit)
            ->get();

        if ($candidates->isEmpty()) {
            return ['products' => [], 'product_context' => null];
        }

        return [
            'products' => $candidates->map(fn (Product $p) => $this->formatProduct($p))->values()->all(),
            'product_context' => $this->buildProductContext($candidates, 3500),
        ];
    }

    /**
     * Chọn top sản phẩm thật trong MySQL sát nhất sau khi Vision đã nhận diện hình ảnh.
     *
     * @return array{products: array<int, array<string, mixed>>, product_context: ?string, requested_limit: ?int, matched_categories: array<int, string>}
     */
    public function findProductsForVision(string $userMessage, ?array $visionAnalysis): array
    {
        if (! is_array($visionAnalysis) || $visionAnalysis === []) {
            return $this->findRelevantProducts($userMessage);
        }

        $combinedParts = array_filter([
            trim($userMessage),
            trim((string) ($visionAnalysis['brand'] ?? '')),
            trim((string) ($visionAnalysis['model_name'] ?? '')),
            trim((string) ($visionAnalysis['product_type'] ?? '')),
            trim((string) ($visionAnalysis['search_keywords'] ?? '')),
        ], fn (string $part) => $part !== '');

        if ($combinedParts === []) {
            return [
                'products' => [],
                'product_context' => null,
                'requested_limit' => null,
                'matched_categories' => [],
            ];
        }

        return $this->findRelevantProducts(implode(' ', $combinedParts));
    }

    /**
     * Lọc đồng bộ danh sách thẻ sản phẩm hiển thị bên dưới theo đúng tên sản phẩm AI nhắc trong answer
     * và tuân thủ nghiêm ngặt giới hạn số lượng khách yêu cầu cho từng nhóm.
     *
     * @param  array<int, array<string, mixed>>  $candidateProducts
     * @param  array<int, string>  $matchedCategories
     * @return array<int, array<string, mixed>>
     */
    public function filterProductsMentionedInAnswer(
        string $answer,
        array $candidateProducts,
        ?int $requestedLimit = null,
        array $matchedCategories = []
    ): array {
        $normalizedAnswer = $this->normalizeText($answer);
        if ($normalizedAnswer === '' || $candidateProducts === []) {
            return [];
        }

        $matches = [];
        foreach ($candidateProducts as $product) {
            if (! is_array($product) || empty($product['name'])) {
                continue;
            }
            $hit = $this->findEarliestMention($normalizedAnswer, $product);
            if ($hit !== null) {
                $matches[] = [
                    'product' => $product,
                    'pos' => $hit['pos'],
                    'length' => $hit['length'],
                ];
            }
        }

        if ($matches === []) {
            return [];
        }

        // Giữ đúng thứ tự sản phẩm xuất hiện trong câu trả lời của AI
        usort($matches, function (array $a, array $b): int {
            if ($a['pos'] !== $b['pos']) {
                return $a['pos'] <=> $b['pos'];
            }

            return $b['length'] <=> $a['length'];
        });

        $perGroupLimit = $requestedLimit ?? self::MAX_RESULTS;
        $isSingleScope = count($matchedCategories) <= 1 && $requestedLimit !== null;
        $seenIds = [];
        $groupCounts = [];
        $result = [];

        foreach ($matches as $entry) {
            $product = $entry['product'];
            $id = $product['id'] ?? null;
            if ($id !== null && isset($seenIds[$id])) {
                continue;
            }

            $groupKey = $this->normalizeText((string) ($product['category'] ?? 'khac'));
            $currentGroupCount = $groupCounts[$groupKey] ?? 0;
            if ($currentGroupCount >= $perGroupLimit) {
                continue;
            }

            $result[] = $product;
            if ($id !== null) {
                $seenIds[$id] = true;
            }
            $groupCounts[$groupKey] = $currentGroupCount + 1;

            if ($isSingleScope && count($result) >= $requestedLimit) {
                break;
            }
        }

        return $result;
    }

    /**
     * @param  array<int, array{key: string, pos: int}>  $categoryMatches
     * @return array{products: array<int, array<string, mixed>>, product_context: ?string, requested_limit: ?int, matched_categories: array<int, string>}
     */
    private function buildGroupedCatalogResponse(
        string $normalizedQuery,
        array $categoryMatches,
        Collection $candidates,
        Collection $activeCategories,
        ?int $requestedLimit
    ): array {
        $perGroupContextLimit = min(self::MAX_ITEMS_PER_GROUP_CONTEXT, max($requestedLimit ?? 3, 3));
        $sections = [];
        $pool = collect();
        $matchedKeys = [];

        $count = count($categoryMatches);
        for ($i = 0; $i < $count; $i++) {
            $catKey = $categoryMatches[$i]['key'];
            $startPos = $categoryMatches[$i]['pos'];
            $endPos = ($i + 1 < $count) ? $categoryMatches[$i + 1]['pos'] : strlen($normalizedQuery);
            $segment = substr($normalizedQuery, $startPos, max(1, $endPos - $startPos));

            $matchedKeys[] = $catKey;
            $categoryLabel = $this->resolveCategoryLabel($catKey, $activeCategories);
            $sortMode = $this->detectPriceSort($segment);
            $segmentBudget = $this->extractBudget($segment);
            $segmentTokens = $this->extractTokens($segment);
            $segmentBrands = $this->detectBrands($segment, $candidates);

            $groupItems = $this->filterProductsByCategoryKey($candidates, $catKey);

            if ($groupItems->isEmpty()) {
                $sections[] = "[Nhóm: {$categoryLabel}]\n- Hiện chưa có sản phẩm nào đang bán trong kho của shop.";
                continue;
            }

            if ($sortMode === 'high' || $sortMode === 'low') {
                $selected = $this->sortProductsByPreference($groupItems, $sortMode)
                    ->take($perGroupContextLimit)
                    ->values();
                $orderLabel = $sortMode === 'high'
                    ? 'sắp xếp ưu tiên cao cấp/giá cao nhất trước'
                    : 'sắp xếp ưu tiên giá dễ tiếp cận/trung bình trước';
            } else {
                $scored = $groupItems->map(function (Product $product) use (
                    $segment,
                    $segmentTokens,
                    $catKey,
                    $segmentBrands,
                    $segmentBudget
                ) {
                    return [
                        'product' => $product,
                        'score' => $this->scoreProduct(
                            $product,
                            $segment,
                            $segmentTokens,
                            [$catKey],
                            $segmentBrands,
                            $segmentBudget
                        ),
                    ];
                });

                $selected = $this->sortScoredEntries($scored, 'relevance')
                    ->take($perGroupContextLimit)
                    ->pluck('product')
                    ->values();
                $orderLabel = 'đang có sẵn tại shop';
            }

            $pool = $pool->concat($selected);
            $linesText = $this->buildProductContext($selected, 1500) ?? '';
            $sections[] = "[Nhóm: {$categoryLabel} ({$orderLabel})]\n{$linesText}";
        }

        $header = $requestedLimit !== null
            ? "YÊU CẦU SỐ LƯỢNG TỪ KHÁCH: Tối đa {$requestedLimit} sản phẩm cho mỗi nhóm có hàng. Nhóm nào ghi chưa có hàng thì báo ngắn gọn 1 câu và chỉ nêu 2-3 tiêu chí chọn cơ bản.\n\n"
            : '';

        $context = Str::limit($header.implode("\n\n", $sections), self::MAX_GROUPED_CONTEXT_CHARS, '...');
        $uniquePool = $pool
            ->unique('id')
            ->map(fn (Product $p) => $this->formatProduct($p))
            ->values()
            ->all();

        return [
            'products' => $uniquePool,
            'product_context' => $context,
            'requested_limit' => $requestedLimit,
            'matched_categories' => array_values(array_unique($matchedKeys)),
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
        return array_column($this->detectCategoriesWithPositions($normalized), 'key');
    }

    /**
     * Trả danh sách danh mục khớp theo đúng thứ tự xuất hiện trong câu hỏi.
     * Loại bỏ "phu kien" nếu chỉ là từ dẫn bao quát ("phụ kiện từ vợt, balo, giày...").
     *
     * @return array<int, array{key: string, pos: int}>
     */
    private function detectCategoriesWithPositions(string $normalized): array
    {
        $matches = [];
        foreach (self::CATEGORY_KEYWORDS as $catKey => $aliases) {
            $earliest = null;
            foreach ($aliases as $alias) {
                $pos = $this->findWordOrPhrasePos($normalized, $alias);
                if ($pos !== null && ($earliest === null || $pos < $earliest)) {
                    $earliest = $pos;
                }
            }
            if ($earliest !== null) {
                $matches[] = ['key' => $catKey, 'pos' => $earliest];
            }
        }

        if ($matches === []) {
            return [];
        }

        $otherCategories = array_filter($matches, fn (array $m) => $m['key'] !== 'phu-kien');
        if ($otherCategories !== []) {
            $hasSpecificAccessory = $this->containsAny($normalized, self::SPECIFIC_ACCESSORY_KEYWORDS);
            $isIntroductoryPhrase = preg_match('/\bphu kien\s+(?:tu|gom|nhu|bao gom|cho)\b/', $normalized) === 1;
            if (! $hasSpecificAccessory && $isIntroductoryPhrase) {
                $matches = array_values($otherCategories);
            }
        }

        usort($matches, fn (array $a, array $b) => $a['pos'] <=> $b['pos']);

        return $matches;
    }

    private function extractRequestedLimit(string $normalized): ?int
    {
        $wordPattern = implode('|', array_keys(self::WORD_NUMBERS));

        // 1. Cụm ràng buộc rõ ràng: "duy nhat 2", "chi 2", "top 2", "dua ra duy nhat 2 san pham"
        if (preg_match(
            '/(?:duy nhat|chi|toi da|top|dua ra|goi y|chon|lay|de xuat|liet ke)\s+(?:duy nhat\s+|chi\s+)?([1-6])(?!\s*(?:[.,]\d|trieu|tr|m|k|nghin|ngan|vnd|dong|u|g|lbs|kg|cm|mm|qua|ngay|thang|nam|buoi|gio|phut|lan|%))\b/',
            $normalized,
            $m
        )) {
            return (int) $m[1];
        }

        if (preg_match(
            '/(?:duy nhat|chi|toi da|top|dua ra|goi y|chon|lay|de xuat|liet ke)\s+(?:duy nhat\s+|chi\s+)?('.$wordPattern.')\s+(?:san pham|mau|cay|doi|chiec|cai|mon|bo|sp)\b/',
            $normalized,
            $m
        )) {
            return self::WORD_NUMBERS[$m[1]] ?? null;
        }

        // 2. Số lượng đi kèm danh từ đếm sản phẩm: "2 san pham", "2 mau", "1 cay", "2 doi"
        if (preg_match(
            '/\b([1-6]|'.$wordPattern.')\s+(?:san pham|mau|cay|doi|chiec|cai|mon|bo|sp)\b/',
            $normalized,
            $m
        )) {
            $token = $m[1];

            return is_numeric($token) ? (int) $token : (self::WORD_NUMBERS[$token] ?? null);
        }

        return null;
    }

    private function detectPriceSort(string $segment): string
    {
        if ($this->containsAny($segment, self::HIGH_TIER_KEYWORDS)) {
            return 'high';
        }
        if ($this->containsAny($segment, self::LOW_TIER_KEYWORDS)) {
            return 'low';
        }

        return 'relevance';
    }

    private function filterProductsByCategoryKey(Collection $candidates, string $catKey): Collection
    {
        return $candidates
            ->filter(fn (Product $p) => $this->productMatchesCategoryKey($p, $catKey))
            ->values();
    }

    private function productMatchesCategoryKey(Product $product, string $catKey): bool
    {
        $catNameNorm = $this->normalizeText($product->category?->name ?? '');
        $catSlugNorm = $this->normalizeText($product->category?->slug ?? '');
        foreach (self::CATEGORY_KEYWORDS[$catKey] ?? [] as $alias) {
            if (
                $this->containsWordOrPhrase($catNameNorm, $alias)
                || $this->containsWordOrPhrase($catSlugNorm, $alias)
                || str_contains($catSlugNorm, $alias)
            ) {
                return true;
            }
        }

        return false;
    }

    private function resolveCategoryLabel(string $catKey, Collection $activeCategories): string
    {
        foreach ($activeCategories as $category) {
            $nameNorm = $this->normalizeText($category->name ?? '');
            $slugNorm = $this->normalizeText($category->slug ?? '');
            foreach (self::CATEGORY_KEYWORDS[$catKey] ?? [] as $alias) {
                if (
                    $this->containsWordOrPhrase($nameNorm, $alias)
                    || $this->containsWordOrPhrase($slugNorm, $alias)
                    || str_contains($slugNorm, $alias)
                ) {
                    return (string) $category->name;
                }
            }
        }

        return match ($catKey) {
            'vot' => 'Vợt cầu lông',
            'giay' => 'Giày cầu lông',
            'qua-cau' => 'Quả cầu lông',
            'balo' => 'Bao vợt & Balo',
            'phu-kien' => 'Phụ kiện cầu lông',
            default => ucfirst($catKey),
        };
    }

    private function sortProductsByPreference(Collection $products, string $sortMode): Collection
    {
        return $products->sort(function (Product $a, Product $b) use ($sortMode): int {
            $priceA = $this->effectivePrice($a);
            $priceB = $this->effectivePrice($b);

            if ($sortMode === 'high' && $priceA !== $priceB) {
                return $priceB <=> $priceA;
            }
            if ($sortMode === 'low' && $priceA !== $priceB) {
                return $priceA <=> $priceB;
            }

            $stockA = $a->stock_quantity > 0 ? 1 : 0;
            $stockB = $b->stock_quantity > 0 ? 1 : 0;
            if ($stockA !== $stockB) {
                return $stockB <=> $stockA;
            }

            return ((int) $b->is_featured) <=> ((int) $a->is_featured);
        })->values();
    }

    private function sortScoredEntries(Collection $entries, string $sortMode): Collection
    {
        return $entries->sort(function (array $a, array $b) use ($sortMode): int {
            /** @var Product $prodA */
            $prodA = $a['product'];
            /** @var Product $prodB */
            $prodB = $b['product'];
            $priceA = $this->effectivePrice($prodA);
            $priceB = $this->effectivePrice($prodB);

            if ($sortMode === 'high' && $priceA !== $priceB) {
                return $priceB <=> $priceA;
            }
            if ($sortMode === 'low' && $priceA !== $priceB) {
                return $priceA <=> $priceB;
            }

            if ($a['score'] !== $b['score']) {
                return $b['score'] <=> $a['score'];
            }

            $stockA = $prodA->stock_quantity > 0 ? 1 : 0;
            $stockB = $prodB->stock_quantity > 0 ? 1 : 0;
            if ($stockA !== $stockB) {
                return $stockB <=> $stockA;
            }

            return ((int) $prodB->is_featured) <=> ((int) $prodA->is_featured);
        })->values();
    }

    /**
     * @param  array<string, mixed>  $product
     * @return array{pos: int, length: int}|null
     */
    private function findEarliestMention(string $normalizedAnswer, array $product): ?array
    {
        $aliases = $this->buildProductMatchAliases($product);
        $best = null;

        foreach ($aliases as $alias) {
            $pos = $this->findWordOrPhrasePos($normalizedAnswer, $alias);
            if ($pos === null) {
                continue;
            }
            $len = strlen($alias);
            if ($best === null || $pos < $best['pos'] || ($pos === $best['pos'] && $len > $best['length'])) {
                $best = ['pos' => $pos, 'length' => $len];
            }
        }

        return $best;
    }

    /**
     * @param  array<string, mixed>  $product
     * @return array<int, string>
     */
    private function buildProductMatchAliases(array $product): array
    {
        $aliases = [];
        $fullName = $this->normalizeText((string) ($product['name'] ?? ''));
        $brand = $this->normalizeText((string) ($product['brand'] ?? ''));
        $sku = $this->normalizeText((string) ($product['sku'] ?? ''));

        if (strlen($fullName) >= 4) {
            $aliases[] = $fullName;
        }

        $withoutPrefix = $fullName;
        foreach (self::GENERIC_PRODUCT_PREFIXES as $prefix) {
            if (str_starts_with($withoutPrefix, $prefix.' ')) {
                $withoutPrefix = trim(substr($withoutPrefix, strlen($prefix)));
                break;
            }
        }
        if (strlen($withoutPrefix) >= 4 && $withoutPrefix !== $fullName) {
            $aliases[] = $withoutPrefix;
        }

        $modelOnly = $withoutPrefix;
        if ($brand !== '' && str_starts_with($modelOnly, $brand.' ')) {
            $modelOnly = trim(substr($modelOnly, strlen($brand)));
        }
        if (strlen($modelOnly) >= 4 && (str_contains($modelOnly, ' ') || preg_match('/\d/', $modelOnly) === 1)) {
            $aliases[] = $modelOnly;
        }

        // Các biến thể rút gọn có tính nhận diện cao: "yonex astrox 100zz", "astrox 100zz", "yonex 65z3"
        $modelTokens = array_values(array_filter(explode(' ', $modelOnly), fn (string $t) => $t !== ''));
        if (count($modelTokens) >= 2) {
            $firstTwo = $modelTokens[0].' '.$modelTokens[1];
            if ($brand !== '') {
                $aliases[] = $brand.' '.$firstTwo;
            }
            if (preg_match('/\d/', $firstTwo) === 1 && strlen($firstTwo) >= 5) {
                $aliases[] = $firstTwo;
            }
        }
        if ($brand !== '' && isset($modelTokens[0]) && preg_match('/\d/', $modelTokens[0]) === 1 && strlen($modelTokens[0]) >= 3) {
            $aliases[] = $brand.' '.$modelTokens[0];
        }

        if (strlen($sku) >= 5) {
            $aliases[] = $sku;
        }

        $aliases = array_values(array_unique(array_filter($aliases, fn (string $a) => strlen($a) >= 4)));
        usort($aliases, fn (string $a, string $b) => strlen($b) <=> strlen($a));

        return $aliases;
    }

    private function findWordOrPhrasePos(string $haystack, string $needle): ?int
    {
        if ($needle === '') {
            return null;
        }

        if (preg_match('/(?<![a-z0-9])'.preg_quote($needle, '/').'(?![a-z0-9])/', $haystack, $m, PREG_OFFSET_CAPTURE) === 1) {
            return (int) $m[0][1];
        }

        return null;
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

    private function buildProductContext(Collection $products, int $maxChars = self::MAX_CONTEXT_CHARS): ?string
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

        return Str::limit(implode("\n", $lines), $maxChars, '...');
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
