-- ============================================================================
-- BADMINTON SHOP - SHARED MYSQL DATABASE SCHEMA & SAMPLE DATA
-- Dự án môn Công Nghệ Mới (Thầy Phúc) - Mô hình 1: Một cửa hàng duy nhất
-- Roles: admin (quản lý hệ thống), seller (quản lý sản phẩm & đơn hàng), customer
-- Charset: utf8mb4 / Collation: utf8mb4_unicode_ci
-- ============================================================================
-- Hướng dẫn sử dụng:
--   Cách 1 (Khuyến nghị khi phát triển Laravel): Dùng `php artisan migrate --seed`
--   Cách 2 (Import trực tiếp MySQL / phpMyAdmin / Workbench / DBeaver):
--     mysql -u root -p < database/badminton_shop.sql
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE DATABASE IF NOT EXISTS `badminton_shop`
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE `badminton_shop`;

-- ============================================================================
-- 1. NGƯỜI DÙNG, PHÂN QUYỀN & ĐĂNG NHẬP MẠNG XÃ HỘI (Google, Facebook)
-- ============================================================================

DROP TABLE IF EXISTS `chat_messages`;
DROP TABLE IF EXISTS `chat_sessions`;
DROP TABLE IF EXISTS `reviews`;
DROP TABLE IF EXISTS `payments`;
DROP TABLE IF EXISTS `order_items`;
DROP TABLE IF EXISTS `orders`;
DROP TABLE IF EXISTS `cart_items`;
DROP TABLE IF EXISTS `carts`;
DROP TABLE IF EXISTS `product_variants`;
DROP TABLE IF EXISTS `products`;
DROP TABLE IF EXISTS `brands`;
DROP TABLE IF EXISTS `categories`;
DROP TABLE IF EXISTS `social_accounts`;
DROP TABLE IF EXISTS `personal_access_tokens`;
DROP TABLE IF EXISTS `failed_jobs`;
DROP TABLE IF EXISTS `job_batches`;
DROP TABLE IF EXISTS `jobs`;
DROP TABLE IF EXISTS `cache_locks`;
DROP TABLE IF EXISTS `cache`;
DROP TABLE IF EXISTS `sessions`;
DROP TABLE IF EXISTS `password_reset_tokens`;
DROP TABLE IF EXISTS `customer_addresses`;
DROP TABLE IF EXISTS `users`;

CREATE TABLE `users` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(255) NOT NULL,
    `username` VARCHAR(100) NULL,
    `email` VARCHAR(255) NOT NULL,
    `phone` VARCHAR(20) NULL,
    `birthday` DATE NULL,
    `gender` VARCHAR(10) NULL,
    `address` TEXT NULL,
    `avatar` VARCHAR(500) NULL,
    `role` ENUM('admin', 'seller', 'customer') NOT NULL DEFAULT 'customer',
    `status` ENUM('active', 'inactive', 'banned') NOT NULL DEFAULT 'active',
    `email_verified_at` TIMESTAMP NULL DEFAULT NULL,
    `password` VARCHAR(255) NULL COMMENT 'NULL neu dang ky chi qua Google/Facebook',
    `verification_code` VARCHAR(255) NULL COMMENT 'Ma OTP da hash gui qua Mailtrap',
    `verification_code_expires_at` TIMESTAMP NULL DEFAULT NULL,
    `remember_token` VARCHAR(100) NULL DEFAULT NULL,
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    `deleted_at` TIMESTAMP NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `users_email_unique` (`email`),
    UNIQUE KEY `users_username_unique` (`username`),
    KEY `users_role_status_index` (`role`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `customer_addresses` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `recipient_name` VARCHAR(100) NOT NULL,
    `label` VARCHAR(32) NULL,
    `phone` VARCHAR(20) NOT NULL,
    `province` VARCHAR(100) NOT NULL,
    `ward` VARCHAR(100) NOT NULL,
    `street` VARCHAR(255) NOT NULL,
    `is_default` TINYINT(1) NOT NULL DEFAULT 0,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL,
    PRIMARY KEY (`id`),
    CONSTRAINT `customer_addresses_user_id_foreign`
        FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `social_accounts` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `provider` ENUM('google', 'facebook') NOT NULL,
    `provider_id` VARCHAR(255) NOT NULL,
    `provider_email` VARCHAR(255) NULL,
    `provider_avatar` VARCHAR(500) NULL,
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `social_accounts_provider_provider_id_unique` (`provider`, `provider_id`),
    KEY `social_accounts_user_id_index` (`user_id`),
    CONSTRAINT `social_accounts_user_id_foreign`
        FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `password_reset_tokens` (
    `email` VARCHAR(255) NOT NULL,
    `token` VARCHAR(255) NOT NULL,
    `created_at` TIMESTAMP NULL DEFAULT NULL,
    PRIMARY KEY (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `sessions` (
    `id` VARCHAR(255) NOT NULL,
    `user_id` BIGINT UNSIGNED NULL DEFAULT NULL,
    `ip_address` VARCHAR(45) NULL DEFAULT NULL,
    `user_agent` TEXT NULL,
    `payload` LONGTEXT NOT NULL,
    `last_activity` INT NOT NULL,
    PRIMARY KEY (`id`),
    KEY `sessions_user_id_index` (`user_id`),
    KEY `sessions_last_activity_index` (`last_activity`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `personal_access_tokens` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `tokenable_type` VARCHAR(255) NOT NULL,
    `tokenable_id` BIGINT UNSIGNED NOT NULL,
    `name` TEXT NOT NULL,
    `token` VARCHAR(64) NOT NULL,
    `abilities` TEXT NULL,
    `last_used_at` TIMESTAMP NULL DEFAULT NULL,
    `expires_at` TIMESTAMP NULL DEFAULT NULL,
    `created_at` TIMESTAMP NULL DEFAULT NULL,
    `updated_at` TIMESTAMP NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `personal_access_tokens_token_unique` (`token`),
    KEY `personal_access_tokens_tokenable_type_tokenable_id_index` (`tokenable_type`, `tokenable_id`),
    KEY `personal_access_tokens_expires_at_index` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 2. HỆ THỐNG LARAVEL (CACHE & QUEUE CHO MAILTRAP)
-- ============================================================================

CREATE TABLE `cache` (
    `key` VARCHAR(255) NOT NULL,
    `value` MEDIUMTEXT NOT NULL,
    `expiration` BIGINT NOT NULL,
    PRIMARY KEY (`key`),
    KEY `cache_expiration_index` (`expiration`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `cache_locks` (
    `key` VARCHAR(255) NOT NULL,
    `owner` VARCHAR(255) NOT NULL,
    `expiration` BIGINT NOT NULL,
    PRIMARY KEY (`key`),
    KEY `cache_locks_expiration_index` (`expiration`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `jobs` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `queue` VARCHAR(255) NOT NULL,
    `payload` LONGTEXT NOT NULL,
    `attempts` SMALLINT UNSIGNED NOT NULL,
    `reserved_at` INT UNSIGNED NULL DEFAULT NULL,
    `available_at` INT UNSIGNED NOT NULL,
    `created_at` INT UNSIGNED NOT NULL,
    PRIMARY KEY (`id`),
    KEY `jobs_queue_index` (`queue`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `job_batches` (
    `id` VARCHAR(255) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `total_jobs` INT NOT NULL,
    `pending_jobs` INT NOT NULL,
    `failed_jobs` INT NOT NULL,
    `failed_job_ids` LONGTEXT NOT NULL,
    `options` MEDIUMTEXT NULL,
    `cancelled_at` INT NULL DEFAULT NULL,
    `created_at` INT NOT NULL,
    `finished_at` INT NULL DEFAULT NULL,
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `failed_jobs` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `uuid` VARCHAR(255) NOT NULL,
    `connection` TEXT NOT NULL,
    `queue` TEXT NOT NULL,
    `payload` LONGTEXT NOT NULL,
    `exception` LONGTEXT NOT NULL,
    `failed_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `failed_jobs_uuid_unique` (`uuid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 3. DANH MỤC, THƯƠNG HIỆU & SẢN PHẨM CẦU LÔNG (SELLER & ADMIN QUẢN LÝ)
-- ============================================================================

CREATE TABLE `categories` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `parent_id` BIGINT UNSIGNED NULL DEFAULT NULL,
    `name` VARCHAR(150) NOT NULL,
    `slug` VARCHAR(180) NOT NULL,
    `description` TEXT NULL,
    `image` VARCHAR(500) NULL,
    `is_active` TINYINT(1) NOT NULL DEFAULT 1,
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `categories_slug_unique` (`slug`),
    KEY `categories_parent_id_foreign` (`parent_id`),
    CONSTRAINT `categories_parent_id_foreign`
        FOREIGN KEY (`parent_id`) REFERENCES `categories` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `brands` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(120) NOT NULL,
    `slug` VARCHAR(150) NOT NULL,
    `country` VARCHAR(100) NULL,
    `logo` VARCHAR(500) NULL,
    `description` TEXT NULL,
    `is_active` TINYINT(1) NOT NULL DEFAULT 1,
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `brands_slug_unique` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `products` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `category_id` BIGINT UNSIGNED NOT NULL,
    `brand_id` BIGINT UNSIGNED NULL DEFAULT NULL,
    `created_by` BIGINT UNSIGNED NULL DEFAULT NULL COMMENT 'Seller hoac Admin tao san pham',
    `name` VARCHAR(255) NOT NULL,
    `slug` VARCHAR(280) NOT NULL,
    `sku` VARCHAR(100) NOT NULL,
    `description` LONGTEXT NULL,
    `specifications` JSON NULL COMMENT 'Thong so ky thuat: weight, balance, flex, max_tension...',
    `base_price` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `sale_price` DECIMAL(12, 2) NULL DEFAULT NULL,
    `stock_quantity` INT UNSIGNED NOT NULL DEFAULT 0,
    `thumbnail` VARCHAR(500) NULL,
    `images` JSON NULL,
    `is_featured` TINYINT(1) NOT NULL DEFAULT 0,
    `status` ENUM('draft', 'active', 'out_of_stock', 'archived') NOT NULL DEFAULT 'active',
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    `deleted_at` TIMESTAMP NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `products_slug_unique` (`slug`),
    UNIQUE KEY `products_sku_unique` (`sku`),
    KEY `products_category_status_index` (`category_id`, `status`),
    KEY `products_brand_id_foreign` (`brand_id`),
    KEY `products_created_by_foreign` (`created_by`),
    CONSTRAINT `products_category_id_foreign`
        FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON DELETE RESTRICT,
    CONSTRAINT `products_brand_id_foreign`
        FOREIGN KEY (`brand_id`) REFERENCES `brands` (`id`) ON DELETE SET NULL,
    CONSTRAINT `products_created_by_foreign`
        FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `product_variants` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `product_id` BIGINT UNSIGNED NOT NULL,
    `sku` VARCHAR(100) NOT NULL,
    `variant_name` VARCHAR(150) NOT NULL COMMENT 'VD: 4U-G5 / Kurenai, Size 41 / Trang',
    `weight_grip` VARCHAR(50) NULL COMMENT 'VD: 3U-G5, 4U-G5, 4U-G6 (danh cho vot)',
    `size` VARCHAR(30) NULL COMMENT 'VD: 39, 40, 41, M, L (danh cho giay/ao)',
    `color` VARCHAR(60) NULL,
    `price` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `stock_quantity` INT UNSIGNED NOT NULL DEFAULT 0,
    `is_active` TINYINT(1) NOT NULL DEFAULT 1,
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `product_variants_sku_unique` (`sku`),
    KEY `product_variants_product_id_foreign` (`product_id`),
    CONSTRAINT `product_variants_product_id_foreign`
        FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 4. GIỎ HÀNG, ĐƠN HÀNG & THANH TOÁN (STRIPE / COD)
-- ============================================================================

CREATE TABLE `carts` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `carts_user_id_unique` (`user_id`),
    CONSTRAINT `carts_user_id_foreign`
        FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `cart_items` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `cart_id` BIGINT UNSIGNED NOT NULL,
    `product_id` BIGINT UNSIGNED NOT NULL,
    `product_variant_id` BIGINT UNSIGNED NULL DEFAULT NULL,
    `quantity` INT UNSIGNED NOT NULL DEFAULT 1,
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `cart_items_cart_id_foreign` (`cart_id`),
    KEY `cart_items_product_id_foreign` (`product_id`),
    KEY `cart_items_product_variant_id_foreign` (`product_variant_id`),
    CONSTRAINT `cart_items_cart_id_foreign`
        FOREIGN KEY (`cart_id`) REFERENCES `carts` (`id`) ON DELETE CASCADE,
    CONSTRAINT `cart_items_product_id_foreign`
        FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE,
    CONSTRAINT `cart_items_product_variant_id_foreign`
        FOREIGN KEY (`product_variant_id`) REFERENCES `product_variants` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `orders` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `order_code` VARCHAR(50) NOT NULL,
    `user_id` BIGINT UNSIGNED NOT NULL COMMENT 'Khach hang dat don',
    `handled_by` BIGINT UNSIGNED NULL DEFAULT NULL COMMENT 'Seller/Admin xu ly don',
    `shipping_name` VARCHAR(255) NOT NULL,
    `shipping_phone` VARCHAR(20) NOT NULL,
    `shipping_address` TEXT NOT NULL,
    `note` TEXT NULL,
    `subtotal` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `shipping_fee` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `discount_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `total_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `payment_method` ENUM('cod', 'stripe') NOT NULL DEFAULT 'cod',
    `payment_status` ENUM('unpaid', 'paid', 'failed', 'refunded') NOT NULL DEFAULT 'unpaid',
    `order_status` ENUM('pending', 'confirmed', 'shipping', 'delivered', 'cancelled') NOT NULL DEFAULT 'pending',
    `tracking_code` VARCHAR(100) NULL,
    `delivered_at` TIMESTAMP NULL,
    `cancelled_at` TIMESTAMP NULL,
    `cancellation_reason` VARCHAR(150) NULL,
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `orders_order_code_unique` (`order_code`),
    KEY `orders_user_status_index` (`user_id`, `order_status`),
    KEY `orders_handled_by_foreign` (`handled_by`),
    CONSTRAINT `orders_user_id_foreign`
        FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT,
    CONSTRAINT `orders_handled_by_foreign`
        FOREIGN KEY (`handled_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `order_items` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `order_id` BIGINT UNSIGNED NOT NULL,
    `product_id` BIGINT UNSIGNED NULL DEFAULT NULL,
    `product_variant_id` BIGINT UNSIGNED NULL DEFAULT NULL,
    `product_name` VARCHAR(255) NOT NULL,
    `variant_name` VARCHAR(150) NULL,
    `unit_price` DECIMAL(12, 2) NOT NULL,
    `quantity` INT UNSIGNED NOT NULL,
    `line_total` DECIMAL(12, 2) NOT NULL,
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `order_items_order_id_foreign` (`order_id`),
    KEY `order_items_product_id_foreign` (`product_id`),
    KEY `order_items_product_variant_id_foreign` (`product_variant_id`),
    CONSTRAINT `order_items_order_id_foreign`
        FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE,
    CONSTRAINT `order_items_product_id_foreign`
        FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE SET NULL,
    CONSTRAINT `order_items_product_variant_id_foreign`
        FOREIGN KEY (`product_variant_id`) REFERENCES `product_variants` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `payments` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `order_id` BIGINT UNSIGNED NOT NULL,
    `provider` ENUM('stripe', 'cod') NOT NULL DEFAULT 'stripe',
    `transaction_id` VARCHAR(255) NULL,
    `stripe_session_id` VARCHAR(255) NULL,
    `stripe_payment_intent_id` VARCHAR(255) NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `currency` VARCHAR(10) NOT NULL DEFAULT 'VND',
    `status` ENUM('pending', 'succeeded', 'failed', 'refunded') NOT NULL DEFAULT 'pending',
    `payload` JSON NULL COMMENT 'Du lieu webhook/response tu Stripe',
    `paid_at` TIMESTAMP NULL DEFAULT NULL,
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `payments_order_id_foreign` (`order_id`),
    KEY `payments_stripe_session_id_index` (`stripe_session_id`),
    KEY `payments_stripe_payment_intent_id_index` (`stripe_payment_intent_id`),
    CONSTRAINT `payments_order_id_foreign`
        FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 5. ĐÁNH GIÁ SẢN PHẨM & CHATBOT TRỢ LÝ AI
-- ============================================================================

CREATE TABLE `reviews` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `product_id` BIGINT UNSIGNED NOT NULL,
    `order_id` BIGINT UNSIGNED NULL DEFAULT NULL,
    `rating` TINYINT UNSIGNED NOT NULL DEFAULT 5,
    `comment` TEXT NULL,
    `is_approved` TINYINT(1) NOT NULL DEFAULT 1,
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    `seller_reply` TEXT NULL,
    `replied_by` BIGINT UNSIGNED NULL DEFAULT NULL,
    `replied_at` TIMESTAMP NULL DEFAULT NULL,

    PRIMARY KEY (`id`),
    KEY `reviews_product_id_foreign` (`product_id`),
    KEY `reviews_user_id_foreign` (`user_id`),
    KEY `reviews_order_id_foreign` (`order_id`),
    KEY `reviews_replied_by_foreign` (`replied_by`),

    CONSTRAINT `reviews_user_id_foreign`
        FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
    CONSTRAINT `reviews_product_id_foreign`
        FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE,
    CONSTRAINT `reviews_order_id_foreign`
        FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE SET NULL,
    CONSTRAINT `reviews_replied_by_foreign`
        FOREIGN KEY (`replied_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `chat_sessions` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` BIGINT UNSIGNED NULL DEFAULT NULL COMMENT 'NULL neu khach vang lai',
    `session_token` VARCHAR(100) NOT NULL,
    `title` VARCHAR(255) NULL DEFAULT 'Tư vấn đồ cầu lông',
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `chat_sessions_session_token_unique` (`session_token`),
    KEY `chat_sessions_user_id_foreign` (`user_id`),
    CONSTRAINT `chat_sessions_user_id_foreign`
        FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `chat_messages` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `chat_session_id` BIGINT UNSIGNED NOT NULL,
    `sender` ENUM('user', 'assistant', 'system') NOT NULL,
    `message` LONGTEXT NOT NULL,
    `metadata` JSON NULL COMMENT 'San pham goi y, do tu tin RAG, tokens...',
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `chat_messages_chat_session_id_foreign` (`chat_session_id`),
    CONSTRAINT `chat_messages_chat_session_id_foreign`
        FOREIGN KEY (`chat_session_id`) REFERENCES `chat_sessions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 6. DỮ LIỆU MẪU BAN ĐẦU (SEED DATA)
-- Mật khẩu mặc định của tất cả tài khoản mẫu: password123
-- ============================================================================

INSERT INTO `users` (`id`, `name`, `username`, `email`, `phone`, `address`, `role`, `status`, `email_verified_at`, `password`) VALUES
(1, 'Quản trị viên Hệ thống', 'admin', 'admin@badmintonshop.local', '0900000001', 'TP. Hồ Chí Minh', 'admin', 'active', NOW(), '$2y$12$MNXaa85nqVv9A/Tt/gO8uuTxxQimMuqa04cLA5B9vEDENATn.FTIq'),
(2, 'Chủ cửa hàng Cầu Lông', 'seller', 'seller@badmintonshop.local', '0900000002', 'TP. Hồ Chí Minh', 'seller', 'active', NOW(), '$2y$12$MNXaa85nqVv9A/Tt/gO8uuTxxQimMuqa04cLA5B9vEDENATn.FTIq'),
(3, 'Khách hàng Mẫu', 'customer', 'customer@badmintonshop.local', '0900000003', 'Quận Thủ Đức, TP. Hồ Chí Minh', 'customer', 'active', NOW(), '$2y$12$MNXaa85nqVv9A/Tt/gO8uuTxxQimMuqa04cLA5B9vEDENATn.FTIq');

INSERT INTO `categories` (`id`, `parent_id`, `name`, `slug`, `description`, `is_active`) VALUES
(1, NULL, 'Vợt cầu lông', 'vot-cau-long', 'Các dòng vợt tấn công, công thủ toàn diện và phản tạt tốc độ.', 1),
(2, NULL, 'Giày cầu lông', 'giay-cau-long', 'Giày chuyên dụng bám sân, êm chân và bảo vệ cổ chân.', 1),
(3, NULL, 'Quả cầu lông', 'qua-cau-long', 'Cầu lông vũ tự nhiên và cầu nhựa thi đấu chuẩn giải.', 1),
(4, NULL, 'Bao vợt & Balo', 'bao-vot-balo', 'Túi vợt cách nhiệt và balo cầu lông nhiều ngăn tiện dụng.', 1),
(5, NULL, 'Phụ kiện cầu lông', 'phu-kien-cau-long', 'Cước đan vợt, quấn cán, vớ và phụ kiện bảo hộ.', 1);

INSERT INTO `brands` (`id`, `name`, `slug`, `country`, `description`, `is_active`) VALUES
(1, 'Yonex', 'yonex', 'Nhật Bản', 'Thương hiệu cầu lông hàng đầu thế giới từ Nhật Bản.', 1),
(2, 'Victor', 'victor', 'Đài Loan', 'Thương hiệu nổi tiếng với dòng vợt tốc độ và sức mạnh.', 1),
(3, 'Li-Ning', 'li-ning', 'Trung Quốc', 'Thương hiệu thể thao cao cấp chuyên dòng vợt kiểm soát và công thủ.', 1),
(4, 'Mizuno', 'mizuno', 'Nhật Bản', 'Thương hiệu nổi bật với công nghệ giày và vợt bền bỉ.', 1);

INSERT INTO `products` (
    `id`, `category_id`, `brand_id`, `created_by`, `name`, `slug`, `sku`,
    `description`, `specifications`, `base_price`, `sale_price`, `stock_quantity`,
    `thumbnail`, `is_featured`, `status`
) VALUES
(
    1, 1, 1, 2,
    'Vợt cầu lông Yonex Astrox 100ZZ Kurenai',
    'vot-cau-long-yonex-astrox-100zz-kurenai',
    'YNX-AX100ZZ-KR',
    'Dòng vợt thiên công cao cấp nổi tiếng với trục Hyper Slim Shaft siêu mỏng, hỗ trợ smash uy lực liên tục.',
    JSON_OBJECT('weight', '3U / 4U', 'grip', 'G5', 'balance', 'Nặng đầu (Head Heavy)', 'flex', 'Siêu cứng (Extra Stiff)', 'max_tension', '28 - 29 lbs', 'play_style', 'Tấn công mạnh mẽ'),
    4690000.00, 4450000.00, 18,
    'https://placehold.co/600x600/0f172a/38bdf8?text=Yonex+Astrox+100ZZ',
    1, 'active'
),
(
    2, 1, 1, 2,
    'Vợt cầu lông Yonex Nanoflare 1000Z',
    'vot-cau-long-yonex-nanoflare-1000z',
    'YNX-NF1000Z',
    'Siêu phẩm tốc độ phản tạt và đánh đôi với khung vợt khí động học tăng tốc độ vung vợt tối đa.',
    JSON_OBJECT('weight', '4U', 'grip', 'G5', 'balance', 'Nhẹ đầu (Head Light)', 'flex', 'Siêu cứng (Extra Stiff)', 'max_tension', '28 lbs', 'play_style', 'Tốc độ, phản tạt, đánh đôi'),
    4550000.00, 4290000.00, 12,
    'https://placehold.co/600x600/facc15/0f172a?text=Yonex+Nanoflare+1000Z',
    1, 'active'
),
(
    3, 1, 2, 2,
    'Vợt cầu lông Victor Thruster Ryuga II',
    'vot-cau-long-victor-thruster-ryuga-2',
    'VIC-TK-RYUGA2',
    'Dòng vợt tấn công sử dụng cán Free Core giúp giảm chấn tốt và tạo lực đập cầu uy lực.',
    JSON_OBJECT('weight', '4U', 'grip', 'G5', 'balance', 'Nặng đầu', 'flex', 'Cứng trung bình', 'max_tension', '31 lbs', 'play_style', 'Tấn công'),
    3490000.00, NULL, 15,
    'https://placehold.co/600x600/312e81/e0e7ff?text=Victor+Ryuga+II',
    1, 'active'
),
(
    4, 1, 3, 2,
    'Vợt cầu lông Li-Ning Halbertec 8000',
    'vot-cau-long-li-ning-halbertec-8000',
    'LN-HBT8000',
    'Vợt công thủ toàn diện thiên về kiểm soát cầu chính xác, dễ làm quen cho người chơi phong trào nâng cao.',
    JSON_OBJECT('weight', '4U', 'grip', 'G5', 'balance', 'Cân bằng', 'flex', 'Trung bình', 'max_tension', '30 lbs', 'play_style', 'Công thủ toàn diện'),
    3850000.00, 3650000.00, 20,
    'https://placehold.co/600x600/064e3b/a7f3d0?text=Li-Ning+Halbertec+8000',
    1, 'active'
),
(
    5, 2, 1, 2,
    'Giày cầu lông Yonex Power Cushion 65Z3',
    'giay-cau-long-yonex-power-cushion-65z3',
    'YNX-SHB65Z3',
    'Đôi giày quốc dân của Yonex với đệm Power Cushion+ hấp thụ lực tối ưu và đế Radial Blade Sole chống trượt.',
    JSON_OBJECT('cushion', 'Power Cushion+', 'sole', 'Radial Blade Sole', 'upper', 'Synthetic Leather', 'fit', 'Standard / Wide'),
    2850000.00, 2690000.00, 30,
    'https://placehold.co/600x600/1e293b/f8fafc?text=Yonex+65Z3',
    1, 'active'
),
(
    6, 3, 1, 2,
    'Ống cầu lông Yonex Aerosensa 50 (12 quả)',
    'ong-cau-long-yonex-aerosensa-50',
    'YNX-AS50',
    'Cầu lông vũ ngỗng cao cấp đạt chuẩn thi đấu quốc tế BWF, đường bay ổn định và độ bền cao.',
    JSON_OBJECT('material', 'Lông ngỗng tự nhiên', 'speed', '77 / 78', 'pack', '12 quả / ống'),
    890000.00, NULL, 50,
    'https://placehold.co/600x600/0f766e/ccfbf1?text=Yonex+AS-50',
    0, 'active'
);

INSERT INTO `product_variants` (`product_id`, `sku`, `variant_name`, `weight_grip`, `size`, `color`, `price`, `stock_quantity`) VALUES
(1, 'YNX-AX100ZZ-KR-4UG5', '4U-G5 / Kurenai', '4U-G5', NULL, 'Kurenai', 4450000.00, 10),
(1, 'YNX-AX100ZZ-KR-3UG5', '3U-G5 / Kurenai', '3U-G5', NULL, 'Kurenai', 4450000.00, 8),
(2, 'YNX-NF1000Z-4UG5', '4U-G5 / Lightning Yellow', '4U-G5', NULL, 'Vàng Đen', 4290000.00, 12),
(3, 'VIC-TK-RYUGA2-4UG5', '4U-G5 / Tím Đen', '4U-G5', NULL, 'Tím Đen', 3490000.00, 15),
(4, 'LN-HBT8000-4UG5', '4U-G5 / Xanh Hồng', '4U-G5', NULL, 'Xanh Hồng', 3650000.00, 20),
(5, 'YNX-SHB65Z3-40', 'Size 40 / Trắng Xanh', NULL, '40', 'Trắng Xanh', 2690000.00, 10),
(5, 'YNX-SHB65Z3-41', 'Size 41 / Trắng Xanh', NULL, '41', 'Trắng Xanh', 2690000.00, 12),
(5, 'YNX-SHB65Z3-42', 'Size 42 / Trắng Xanh', NULL, '42', 'Trắng Xanh', 2690000.00, 8),
(6, 'YNX-AS50-77', 'Tốc độ 77 (12 quả)', NULL, '77', 'Trắng', 890000.00, 50);

SET FOREIGN_KEY_CHECKS = 1;
