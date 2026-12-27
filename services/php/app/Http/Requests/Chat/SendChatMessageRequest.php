<?php

namespace App\Http\Requests\Chat;

use Illuminate\Foundation\Http\FormRequest;

class SendChatMessageRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $message = $this->input('message');
        $sessionToken = $this->input('session_token');

        $this->merge([
            'message' => is_string($message) ? trim($message) : $message,
            'session_token' => is_string($sessionToken) && trim($sessionToken) !== ''
                ? trim($sessionToken)
                : null,
        ]);
    }

    public function rules(): array
    {
        return [
            'message' => ['required', 'string', 'min:1', 'max:2000'],
            'session_token' => ['nullable', 'string', 'max:100'],
            'mode' => ['nullable', 'in:auto,local,cloud'],
        ];
    }

    public function messages(): array
    {
        return [
            'message.required' => 'Vui lòng nhập nội dung câu hỏi.',
            'message.max' => 'Câu hỏi không được vượt quá 2000 ký tự.',
            'mode.in' => 'Chế độ xử lý không hợp lệ (chỉ nhận auto, local hoặc cloud).',
        ];
    }
}
