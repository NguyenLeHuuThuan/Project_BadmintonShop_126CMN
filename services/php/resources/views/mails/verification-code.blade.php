<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="UTF-8">
    <title>Mã xác thực BadmintonShop</title>
</head>
<body style="margin:0; padding:24px; background:#F7F8FA; font-family:Arial,sans-serif; line-height:1.6; color:#172B4D;">
    <div style="max-width:520px; margin:auto; padding:24px; background:#FFFFFF; border:1px solid #DCE1EB; border-radius:12px;">
        <div style="font-size:22px; font-weight:bold;">Badminton<span style="color:#D92332;">Shop</span></div>
        <h2 style="font-size:20px;">Xin chào {{ $username }},</h2>
        <p>{{ match ($purpose) {
            'recovery' => 'Sử dụng mã sau để đặt lại mật khẩu.',
            'social' => 'Sử dụng mã sau để xác nhận email khi đăng nhập bằng Google hoặc Facebook.',
            'profile-email' => 'Sử dụng mã sau để xác nhận yêu cầu đổi email đăng nhập.',
            default => 'Sử dụng mã sau để xác thực email đăng ký tài khoản.',
        } }}</p>
        <p style="font: bold 28px monospace; letter-spacing:6px; color:#D92332;">{{ $code }}</p>
        <p>Mã có hiệu lực trong <strong>10 phút</strong>. Vui lòng giữ riêng mã này.</p>
    </div>
</body>
</html>
