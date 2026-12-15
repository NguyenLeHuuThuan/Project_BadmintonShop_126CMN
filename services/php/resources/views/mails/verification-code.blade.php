<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="UTF-8">
    <title>Xác thực tài khoản - Badminton Shop</title>
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a;">
    <h2>Xin chào {{ $username }},</h2>
    <p>Cảm ơn bạn đã đăng ký tài khoản tại <strong>Badminton Shop</strong>.</p>
    <p>Mã xác thực (OTP) của bạn là:</p>
    <p style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #0284c7;">
        {{ $code }}
    </p>
    <p>Mã có hiệu lực trong vòng <strong>10 phút</strong>. Vui lòng không chia sẻ mã này cho bất kỳ ai.</p>
</body>
</html>
