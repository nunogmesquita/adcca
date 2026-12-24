package pt.adcca.error

import org.slf4j.LoggerFactory
import org.springframework.core.Ordered
import org.springframework.core.annotation.Order
import org.springframework.dao.DataIntegrityViolationException
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.http.ProblemDetail
import org.springframework.http.ResponseEntity
import org.springframework.http.converter.HttpMessageNotReadableException
import org.springframework.orm.ObjectOptimisticLockingFailureException
import org.springframework.web.bind.MethodArgumentNotValidException
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice
import org.springframework.web.method.annotation.HandlerMethodValidationException
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException
import org.springframework.web.multipart.MaxUploadSizeExceededException
import software.amazon.awssdk.services.cognitoidentityprovider.model.AliasExistsException
import software.amazon.awssdk.services.cognitoidentityprovider.model.UsernameExistsException

/**
 * Runs before Spring Boot's built-in ProblemDetails handler (spring.mvc.problemdetails.enabled),
 * which otherwise claims MethodArgumentNotValidException and answers with a generic English
 * "Invalid request content." instead of the per-field messages below.
 */
@RestControllerAdvice
@Order(Ordered.HIGHEST_PRECEDENCE)
class GlobalExceptionHandler {

    @ExceptionHandler(NotFoundException::class)
    fun handleNotFound(ex: NotFoundException): ProblemDetail {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.message ?: "Resource not found")
    }

    @ExceptionHandler(BadRequestException::class)
    fun handleBadRequest(ex: BadRequestException): ProblemDetail {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, ex.message ?: "Bad request")
    }

    @ExceptionHandler(ConflictException::class)
    fun handleConflict(ex: ConflictException): ProblemDetail {
        val detail = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.message ?: "Conflict")
        ex.code?.let { detail.setProperty("code", it) }
        return detail
    }

    @ExceptionHandler(ForbiddenException::class)
    fun handleForbidden(ex: ForbiddenException): ProblemDetail {
        val detail = ProblemDetail.forStatusAndDetail(HttpStatus.FORBIDDEN, ex.message ?: "Forbidden")
        ex.code?.let { detail.setProperty("code", it) }
        return detail
    }

    @ExceptionHandler(UnauthorizedException::class)
    fun handleUnauthorized(ex: UnauthorizedException): ProblemDetail {
        return ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, ex.message ?: "Unauthorized")
    }

    @ExceptionHandler(MethodArgumentNotValidException::class)
    fun handleValidation(ex: MethodArgumentNotValidException): ProblemDetail {
        val errors = ex.bindingResult.fieldErrors.associate {
            it.field to (it.defaultMessage ?: Messages.VALIDATION_INVALID_VALUE)
        }
        val detail = ProblemDetail.forStatusAndDetail(
            HttpStatus.BAD_REQUEST,
            Messages.VALIDATION_INVALID_INPUT,
        )
        detail.setProperty("errors", errors)
        return detail
    }

    /** A body that is not valid JSON, or a value of the wrong type (text where a number goes). */
    @ExceptionHandler(HttpMessageNotReadableException::class)
    fun handleUnreadable(ex: HttpMessageNotReadableException): ProblemDetail {
        val cause = ex.mostSpecificCause
        log.warn("Unreadable request body: {}: {}", cause.javaClass.simpleName, cause.message?.take(LOGGED_CAUSE_MAX))
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, Messages.REQUEST_UNREADABLE)
    }

    /** A path or query value of the wrong type, such as a malformed id. */
    @ExceptionHandler(MethodArgumentTypeMismatchException::class)
    fun handleTypeMismatch(ex: MethodArgumentTypeMismatchException): ProblemDetail {
        log.warn("Rejected parameter {}: wrong type", ex.name)
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, Messages.VALIDATION_INVALID_INPUT)
    }

    /** A constraint on a method parameter (a @RequestParam or @PathVariable) failed. */
    @ExceptionHandler(HandlerMethodValidationException::class)
    fun handleMethodValidation(ex: HandlerMethodValidationException): ProblemDetail {
        val first = ex.allErrors.firstNotNullOfOrNull { it.defaultMessage }
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, first ?: Messages.VALIDATION_INVALID_INPUT)
    }

    @ExceptionHandler(MaxUploadSizeExceededException::class)
    fun handleUploadTooLarge(ex: MaxUploadSizeExceededException): ProblemDetail {
        log.warn("Upload too large: {}", ex.maxUploadSize)
        return ProblemDetail.forStatusAndDetail(HttpStatus.PAYLOAD_TOO_LARGE, Messages.UPLOAD_TOO_LARGE)
    }

    @ExceptionHandler(TooManyRequestsException::class)
    fun handleTooManyRequests(ex: TooManyRequestsException): ResponseEntity<ProblemDetail> {
        val problem = ProblemDetail.forStatusAndDetail(HttpStatus.TOO_MANY_REQUESTS, ex.message ?: "Too many requests")
        val response = ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
        ex.retryAfterSeconds?.let { response.header(HttpHeaders.RETRY_AFTER, it.toString()) }
        return response.body(problem)
    }

    /** A service we depend on did not answer; nothing was done, so trying again later is safe. */
    @ExceptionHandler(ServiceUnavailableException::class)
    fun handleServiceUnavailable(ex: ServiceUnavailableException): ProblemDetail =
        ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE, ex.message ?: "Service unavailable")

    /**
     * Usually a malformed value reaching an enum or UUID parser. The raw message names internal
     * classes ("No enum constant pt.adcca..."), so it is logged, not returned.
     */
    @ExceptionHandler(IllegalArgumentException::class)
    fun handleIllegalArgument(ex: IllegalArgumentException): ProblemDetail {
        log.warn("Rejected invalid argument: {}", ex.message)
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, Messages.VALIDATION_INVALID_INPUT)
    }

    /** Cognito already has a login for the email: an invite or an email change would duplicate it. */
    @ExceptionHandler(UsernameExistsException::class, AliasExistsException::class)
    fun handleLoginExists(ex: RuntimeException): ProblemDetail {
        log.info("Cognito refused a duplicate login: {}", ex.javaClass.simpleName)
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, Messages.LOGIN_EMAIL_TAKEN)
    }

    /** A database constraint (unique, foreign key) refused the change: a conflict, not a crash. */
    @ExceptionHandler(DataIntegrityViolationException::class)
    fun handleDataIntegrityViolation(ex: DataIntegrityViolationException): ProblemDetail {
        // Only the constraint: Postgres' message repeats the value (an email, a NIF), and ERROR and
        // WARN lines are emailed by the log notifier.
        val constraint = generateSequence<Throwable>(ex) { it.cause }
            .filterIsInstance<org.hibernate.exception.ConstraintViolationException>()
            .firstNotNullOfOrNull { it.constraintName }
            ?: ex.mostSpecificCause.javaClass.simpleName
        log.warn("Data integrity violation on {}", constraint)
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, Messages.DATA_CONFLICT)
    }

    /** Someone else changed the record first (optimistic @Version check). */
    @ExceptionHandler(ObjectOptimisticLockingFailureException::class)
    fun handleOptimisticLock(ex: ObjectOptimisticLockingFailureException): ProblemDetail {
        log.info("Optimistic lock conflict: {}", ex.message)
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, Messages.CONCURRENT_MODIFICATION)
    }

    private companion object {
        private val log = LoggerFactory.getLogger(GlobalExceptionHandler::class.java)
        private const val LOGGED_CAUSE_MAX = 300
    }
}

class NotFoundException(message: String) : RuntimeException(message)
class BadRequestException(message: String) : RuntimeException(message)

/** [code] is a stable, machine-readable reason the SPA can act on, returned as the problem's `code`. */
class ConflictException(message: String, val code: String? = null) : RuntimeException(message)

/** [code] is a stable, machine-readable reason the SPA can act on, returned as the problem's `code`. */
class ForbiddenException(message: String, val code: String? = null) : RuntimeException(message)
class ServiceUnavailableException(message: String) : RuntimeException(message)
class UnauthorizedException(message: String) : RuntimeException(message)

/** [retryAfterSeconds], when known, is sent as the Retry-After header. */
class TooManyRequestsException(message: String, val retryAfterSeconds: Long? = null) : RuntimeException(message)
