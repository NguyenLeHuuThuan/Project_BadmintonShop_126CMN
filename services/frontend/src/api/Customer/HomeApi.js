import axiosClient from "./axiosClient";

const FALLBACK_PRODUCT_IMAGE =
    "https://placehold.co/600x600/e5e7eb/1e293b?text=BadmintonShop";

const CATEGORY_FILTER_KEY_MAP = {
    "vot-cau-long": "racket",
    "giay-cau-long": "shoes",
    "qua-cau-long": "shuttlecock",
    "bao-vot-balo": "bag",
    "phu-kien-cau-long": "accessory",
};

export function getCategoryFilterKey(slug) {
    return CATEGORY_FILTER_KEY_MAP[slug] || slug;
}

export function mapProductForCard(item) {
    return {
        id: item.id,
        name: item.name || "",
        brand: item.brand_name ? String(item.brand_name).toUpperCase() : "",
        image: item.thumbnail || FALLBACK_PRODUCT_IMAGE,
        price: Number(item.price ?? 0),
        original_price:
            item.original_price !== null && item.original_price !== undefined
                ? Number(item.original_price)
                : null,
        discount_percent: Number(item.discount_percent ?? 0),
        in_stock: Boolean(item.in_stock),
        rating: Number(item.rating ?? 0),
        review_count: Number(item.review_count ?? 0),
        // Database hiện chưa có bảng yêu thích (wishlists/favorites)
        is_favorite: false,
    };
}

const homeApi = {
    /**
     * Lấy dữ liệu tổng hợp trang chủ từ Laravel API (GET /api/home)
     */
    async getHomeOverview({ featuredLimit = 4, perPage = 4 } = {}) {
        const response = await axiosClient.get("/home", {
            params: {
                featured_limit: featuredLimit,
                per_page: perPage,
            },
        });

        const payload = response.data;
        if (!payload?.success || !payload?.data) {
            throw new Error(payload?.message || "Không thể tải dữ liệu trang chủ");
        }

        const { summary, categories, brands, featured_products, products } = payload.data;

        return {
            summary: {
                categoriesCount: Number(summary?.categories_count ?? 0),
                brandsCount: Number(summary?.brands_count ?? 0),
                productsCount: Number(summary?.products_count ?? 0),
            },
            categories: Array.isArray(categories) ? categories : [],
            brands: Array.isArray(brands) ? brands : [],
            featuredProducts: Array.isArray(featured_products)
                ? featured_products.map(mapProductForCard)
                : [],
            products: {
                items: Array.isArray(products?.items)
                    ? products.items.map(mapProductForCard)
                    : [],
                pagination: {
                    currentPage: Number(products?.pagination?.current_page ?? 1),
                    lastPage: Number(products?.pagination?.last_page ?? 1),
                    perPage: Number(products?.pagination?.per_page ?? perPage),
                    total: Number(products?.pagination?.total ?? 0),
                },
            },
        };
    },

    /**
     * Lấy danh sách sản phẩm đang bán theo trang (GET /api/home/products)
     */
    async getActiveProducts({ page = 1, perPage = 4 } = {}) {
        const response = await axiosClient.get("/home/products", {
            params: {
                page,
                per_page: perPage,
            },
        });

        const payload = response.data;
        if (!payload?.success || !payload?.data) {
            throw new Error(payload?.message || "Không thể tải danh sách sản phẩm");
        }

        const { items, pagination } = payload.data;

        return {
            items: Array.isArray(items) ? items.map(mapProductForCard) : [],
            pagination: {
                currentPage: Number(pagination?.current_page ?? page),
                lastPage: Number(pagination?.last_page ?? 1),
                perPage: Number(pagination?.per_page ?? perPage),
                total: Number(pagination?.total ?? 0),
            },
        };
    },
};

export default homeApi;
