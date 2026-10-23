package pt.adcca.error

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Test
import org.springframework.dao.DataIntegrityViolationException
import org.springframework.orm.ObjectOptimisticLockingFailureException
import software.amazon.awssdk.services.cognitoidentityprovider.model.AliasExistsException
import software.amazon.awssdk.services.cognitoidentityprovider.model.UsernameExistsException

class GlobalExceptionHandlerTest {

    private val handler = GlobalExceptionHandler()

    @Test
    fun `an illegal argument is a 400 without internal details`() {
        val problem = handler.handleIllegalArgument(
            IllegalArgumentException("No enum constant pt.adcca.model.InvoiceStatus.BOGUS"),
        )

        assertEquals(400, problem.status)
        assertEquals(Messages.VALIDATION_INVALID_INPUT, problem.detail)
        assertFalse(problem.detail!!.contains("pt.adcca"))
    }

    @Test
    fun `a database constraint violation is a 409, not a 500`() {
        val problem = handler.handleDataIntegrityViolation(
            DataIntegrityViolationException("duplicate key value violates unique constraint \"x\""),
        )

        assertEquals(409, problem.status)
        assertEquals(Messages.DATA_CONFLICT, problem.detail)
    }

    @Test
    fun `a 429 carries Retry-After only when the wait is known`() {
        val locked = handler.handleTooManyRequests(TooManyRequestsException("locked", retryAfterSeconds = 120))
        val plain = handler.handleTooManyRequests(TooManyRequestsException("slow down"))

        assertEquals(429, locked.statusCode.value())
        assertEquals("120", locked.headers.getFirst("Retry-After"))
        assertEquals("locked", locked.body!!.detail)
        assertEquals(null, plain.headers.getFirst("Retry-After"))
    }

    @Test
    fun `a concurrent modification is a 409`() {
        val problem = handler.handleOptimisticLock(ObjectOptimisticLockingFailureException(Any::class.java, "id"))

        assertEquals(409, problem.status)
        assertEquals(Messages.CONCURRENT_MODIFICATION, problem.detail)
    }

    @Test
    fun `a login that already exists in Cognito is a 409 saying the email has an account`() {
        listOf<RuntimeException>(
            UsernameExistsException.builder().message("exists").build(),
            AliasExistsException.builder().message("alias").build(),
        ).forEach {
            val problem = handler.handleLoginExists(it)

            assertEquals(409, problem.status)
            assertEquals("Este email já tem uma conta", problem.detail)
        }
    }
}
