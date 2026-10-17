package pt.adcca.service

import java.time.Instant
import java.time.temporal.ChronoUnit
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import pt.adcca.model.Athlete
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation

/** The declaration that counts is the one on the athlete's latest enrollment. */
class PhysicalConsentTest {

    private val parent = Parent(name = "P", email = "p@x.pt", relation = ParentRelation.MAE, nif = "1", address = "A")
    private val athlete = Athlete(name = "A", birthDate = java.time.LocalDate.of(2013, 1, 1), gender = Gender.M, parent = parent)

    private fun submission(daysAgo: Long, physical: Boolean?) = EnrollmentSubmission(
        athlete = athlete,
        parent = parent,
        season = "2026/2027",
        consentCancel = true,
        consentData = true,
        consentPhysical = physical,
    ).apply { createdAt = Instant.now().minus(daysAgo, ChronoUnit.DAYS) }

    @Test
    fun `no enrollment, or one that never asked, is no consent`() {
        assertFalse(PhysicalConsent.granted(emptyList()))
        assertFalse(PhysicalConsent.granted(listOf(submission(1, null))))
        assertFalse(PhysicalConsent.granted(listOf(submission(1, false))))
    }

    @Test
    fun `a ticked declaration is consent`() {
        assertTrue(PhysicalConsent.granted(listOf(submission(1, true))))
    }

    @Test
    fun `the latest enrollment decides, so withdrawing it on a renewal counts`() {
        assertFalse(PhysicalConsent.granted(listOf(submission(400, true), submission(1, false))))
        assertTrue(PhysicalConsent.granted(listOf(submission(400, false), submission(1, true))))
    }
}
