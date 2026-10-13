package pt.adcca.service

import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import pt.adcca.config.OtpProperties

class UploadGrantServiceTest {

    private val properties = OtpProperties(jwtSecret = "x".repeat(OtpProperties.MIN_SECRET_BYTES))
    private val service = UploadGrantService(properties)

    @Test
    fun `a grant lists exactly the entities it was issued for`() {
        val athlete = UUID.randomUUID()
        val parent = UUID.randomUUID()

        val grant = service.issue(setOf(athlete, parent))

        assertEquals(setOf(athlete, parent), service.entityIdsOrNull(grant))
    }

    @Test
    fun `a tampered or foreign token is not a grant`() {
        val grant = service.issue(setOf(UUID.randomUUID()))

        assertNull(service.entityIdsOrNull(grant.dropLast(2) + "xx"))
        assertNull(service.entityIdsOrNull(null))
        // A parent verification token is signed with the same key but is not an upload grant.
        assertNull(service.entityIdsOrNull(ParentVerificationTokenService(properties).issue("a@b.pt")))
    }
}
