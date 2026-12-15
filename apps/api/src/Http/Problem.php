<?php

declare(strict_types=1);

namespace App\Http;

use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;

/**
 * An error of the API, as "application/problem+json" (RFC 9457). Its "code" names the error for the web app,
 * which shows its own message in the language of the visitor; "title" and "detail" are for developers.
 */
final readonly class Problem
{
    /**
     * @param array<string, mixed> $extra   more members, such as the invalid fields
     * @param array<mixed>         $headers as HttpExceptionInterface::getHeaders() gives them
     */
    public static function response(int $status, string $code, ?string $detail = null, array $extra = [], array $headers = []): JsonResponse
    {
        $body = ['type' => 'about:blank', 'title' => Response::$statusTexts[$status] ?? 'Error', 'status' => $status, 'code' => $code];
        if (null !== $detail) {
            $body['detail'] = $detail;
        }

        return new JsonResponse([...$body, ...$extra], $status, ['Content-Type' => 'application/problem+json', ...$headers]);
    }
}
