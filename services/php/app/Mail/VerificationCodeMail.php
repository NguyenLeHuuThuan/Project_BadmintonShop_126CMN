<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class VerificationCodeMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        #[\SensitiveParameter] public readonly string $code,
        public readonly string $username,
        public readonly string $purpose = 'registration',
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: $this->purpose === 'recovery'
                ? '[BadmintonShop] Mã đặt lại mật khẩu'
                : '[BadmintonShop] Mã xác thực email',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'mails.verification-code',
        );
    }
}
