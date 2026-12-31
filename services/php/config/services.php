<?php

return [
    'google' => [
        'client_id' => env('GOOGLE_CLIENT_ID'),
        'client_secret' => env('GOOGLE_CLIENT_SECRET'),
        'redirect' => env('GOOGLE_REDIRECT_URI'),
    ],

    'facebook' => [
        'client_id' => env('FACEBOOK_CLIENT_ID'),
        'client_secret' => env('FACEBOOK_CLIENT_SECRET'),
        'redirect' => env('FACEBOOK_REDIRECT_URI'),
    ],

    'stripe' => [
        'key' => env('STRIPE_KEY'),
        'secret' => env('STRIPE_SECRET'),
        'webhook_secret' => env('STRIPE_WEBHOOK_SECRET'),
    ],

    'fastapi' => [
        'url' => env('FASTAPI_URL', 'http://fastapi:8000'),
        'timeout' => (int) env('FASTAPI_TIMEOUT', 150),
    ],

    'chatbot' => [
        'internal_secret' => env('CHATBOT_INTERNAL_SECRET', ''),
        'id_salt' => env('CHATBOT_ID_SALT', ''),
        'vision_daily_limit' => (int) env('CHATBOT_VISION_DAILY_LIMIT', 15),
        'lock_ttl' => (int) env('CHATBOT_LOCK_TTL', 165),
    ],
];
