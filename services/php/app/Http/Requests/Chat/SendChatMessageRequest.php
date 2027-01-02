<?php

namespace App\Http\Requests\Chat;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class SendChatMessageRequest extends FormRequest
{
    private const ALLOWED_IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
    private const MAX_IMAGE_BYTES = 2_621_440; // 2.5MB

    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $message = $this->input('message');
        $sessionToken = $this->input('session_token');
        $imageBase64 = $this->input('image_base64');
        $imageMimeType = $this->input('image_mime_type');

        $cleanMessage = is_string($message) ? trim(str_replace("\0", '', $message)) : '';
        $cleanToken = is_string($sessionToken) ? trim(str_replace("\0", '', $sessionToken)) : '';

        $this->merge([
            'message' => $cleanMessage,
            'session_token' => $cleanToken !== '' ? $cleanToken : null,
            'image_base64' => is_string($imageBase64) && trim($imageBase64) !== ''
                ? trim($imageBase64)
                : null,
            'image_mime_type' => is_string($imageMimeType) && trim($imageMimeType) !== ''
                ? strtolower(trim($imageMimeType))
                : null,
        ]);
    }

    public function rules(): array
    {
        return [
            'message' => ['nullable', 'string', 'max:2000'],
            'session_token' => ['nullable', 'string', 'max:100', 'regex:/^[A-Za-z0-9\-_]+$/'],
            'mode' => ['nullable', 'in:auto,local,cloud'],
            'image_base64' => ['nullable', 'string', 'max:3800000'],
            'image_mime_type' => ['nullable', 'in:image/jpeg,image/png,image/webp'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $message = (string) ($this->input('message') ?? '');
            $rawImage = (string) ($this->input('image_base64') ?? '');
            $rawMime = (string) ($this->input('image_mime_type') ?? '');

            if ($message === '' && $rawImage === '') {
                $validator->errors()->add('message', 'Vui lòng nhập câu hỏi hoặc đính kèm hình ảnh sản phẩm.');

                return;
            }

            if ($rawImage === '') {
                return;
            }

            $b64Body = '';
            if (str_starts_with(strtolower($rawImage), 'data:')) {
                if (! preg_match('/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+\/=\s]+)$/i', $rawImage, $matches)) {
                    $validator->errors()->add('image_base64', 'Định dạng ảnh không hợp lệ. Chỉ hỗ trợ ảnh JPEG, PNG hoặc WebP.');

                    return;
                }
                $b64Body = preg_replace('/\s+/', '', $matches[2]) ?? '';
            } else {
                if (! in_array($rawMime, self::ALLOWED_IMAGE_MIMES, true)) {
                    $validator->errors()->add('image_mime_type', 'Thiếu hoặc sai định dạng ảnh (chỉ hỗ trợ image/jpeg, image/png, image/webp).');

                    return;
                }
                $b64Body = preg_replace('/\s+/', '', $rawImage) ?? '';
            }

            $decoded = base64_decode($b64Body, true);
            if ($decoded === false || $decoded === '') {
                $validator->errors()->add('image_base64', 'Dữ liệu hình ảnh không hợp lệ.');

                return;
            }

            if (strlen($decoded) > self::MAX_IMAGE_BYTES) {
                $validator->errors()->add('image_base64', 'Dung lượng ảnh vượt quá giới hạn 2.5MB. Vui lòng chọn ảnh nhẹ hơn.');

                return;
            }

            $headerSample = ltrim(substr($decoded, 0, 64));
            if (preg_match('/^(?:<svg|<!doctype|<html|<script|<\?xml|<\?php)/i', $headerSample) === 1) {
                $validator->errors()->add('image_base64', 'Nội dung tệp ảnh không an toàn hoặc không hợp lệ.');
            }
        });
    }

    public function messages(): array
    {
        return [
            'message.max' => 'Câu hỏi không được vượt quá 2000 ký tự.',
            'session_token.regex' => 'Mã phiên trò chuyện không hợp lệ.',
            'mode.in' => 'Chế độ xử lý không hợp lệ (chỉ nhận auto, local hoặc cloud).',
            'image_base64.max' => 'Dung lượng ảnh vượt quá giới hạn 2.5MB. Vui lòng chọn ảnh nhẹ hơn.',
            'image_mime_type.in' => 'Định dạng ảnh không hợp lệ. Chỉ hỗ trợ ảnh JPEG, PNG hoặc WebP.',
        ];
    }
}
