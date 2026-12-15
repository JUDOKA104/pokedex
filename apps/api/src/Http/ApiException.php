<?php

declare(strict_types=1);

namespace App\Http;

use DateTimeImmutable;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * An error the web app can act on: its code, such as "email_taken", becomes the "code" of the problem.
 */
final class ApiException extends HttpException
{
    /**
     * @param array<string, string> $headers
     */
    public function __construct(int $status, public readonly string $problemCode, string $detail, array $headers = [])
    {
        parent::__construct($status, $detail, headers: $headers);
    }

    public static function tooManyRequests(DateTimeImmutable $retryAfter): self
    {
        return new self(429, 'too_many_requests', 'Too many requests: try again later.', [
            'Retry-After' => (string) max(1, $retryAfter->getTimestamp() - time()),
        ]);
    }
}
