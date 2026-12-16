<?php

declare(strict_types=1);

namespace App\EventListener;

use App\Http\ApiException;
use App\Http\Problem;
use InvalidArgumentException;
use Psr\Log\LoggerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\Validator\ConstraintViolationInterface;
use Symfony\Component\Validator\Exception\ValidationFailedException;

/**
 * Turns every error of the API into a problem (RFC 9457). An unexpected error is logged, and its message
 * stays on the server, except in debug.
 *
 * Runs after the firewall, which answers the authentication errors itself (JsonAuthenticationHandler).
 */
#[AsEventListener(KernelEvents::EXCEPTION, priority: -10)]
final readonly class ApiExceptionListener
{
    public function __construct(
        private LoggerInterface $logger,
        #[Autowire(param: 'kernel.debug')]
        private bool $debug,
    ) {
    }

    public function __invoke(ExceptionEvent $event): void
    {
        // Decoded as the router reads it: /%61pi/ is an address of the API too.
        if (!str_starts_with(rawurldecode($event->getRequest()->getPathInfo()), '/api/')) {
            return;
        }

        $exception = $event->getThrowable();
        if (!$exception instanceof HttpExceptionInterface) {
            $this->logger->error('Unexpected error in the API: {message}', ['message' => $exception->getMessage(), 'exception' => $exception]);
            $event->setResponse(Problem::response(500, 'internal_error', $this->debug ? $exception->getMessage() : null));

            return;
        }

        $status = $exception->getStatusCode();
        // A method the administration does not take would tell that its address exists.
        if (405 === $status && AdminOnlyListener::isAdministration($event->getRequest()->getPathInfo())) {
            $exception = new NotFoundHttpException();
            $status = 404;
        }
        $violations = $exception->getPrevious() instanceof ValidationFailedException ? $exception->getPrevious()->getViolations() : [];
        $extra = [];
        foreach ($violations as $violation) {
            $extra['violations'][] = self::violation($violation);
        }

        $event->setResponse(Problem::response(
            $status,
            match (true) {
                $exception instanceof ApiException => $exception->problemCode,
                [] !== $extra => 'invalid_input',
                default => self::code($status),
            },
            // The message of the app, written for the visitor. That of Symfony tells of the inside (a route
            // and the Host asked, a role): shown for an unexpected error in debug only.
            $exception instanceof ApiException || [] !== $extra || ($status >= 500 && $this->debug) ? $exception->getMessage() : null,
            $extra,
            $exception->getHeaders(),
        ));
    }

    /**
     * @return array{field: string, code: string, message: string}
     */
    private static function violation(ConstraintViolationInterface $violation): array
    {
        return [
            'field' => $violation->getPropertyPath(),
            'code' => self::violationCode($violation),
            'message' => (string) $violation->getMessage(),
        ];
    }

    /**
     * A readable code, such as "too_long" or "duplicate_species", from the name the constraint gives the error.
     */
    private static function violationCode(ConstraintViolationInterface $violation): string
    {
        $code = (string) $violation->getCode();
        $constraint = $violation->getConstraint();
        try {
            $name = null !== $constraint ? $constraint::getErrorName($code) : $code;
        } catch (InvalidArgumentException) {
            $name = $code;
        }

        return '' !== $name ? strtolower((string) preg_replace('/_ERROR$/', '', $name)) : 'invalid';
    }

    private static function code(int $status): string
    {
        return match ($status) {
            400 => 'bad_request',
            401 => 'unauthenticated',
            403 => 'forbidden',
            404 => 'not_found',
            405 => 'method_not_allowed',
            409 => 'conflict',
            413 => 'payload_too_large',
            415 => 'unsupported_media_type',
            422 => 'invalid_input',
            429 => 'too_many_requests',
            default => $status >= 500 ? 'internal_error' : 'error',
        };
    }
}
