package pt.adcca

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.dao.DataIntegrityViolationException
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Invoice
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentRepository
import java.math.BigDecimal
import java.time.LocalDate

/**
 * Verifies the schema-level correctness backstops added for prod-readiness:
 * - unique (parent_id, reference_month) on invoices
 * - partial unique index on non-cancelled (athlete_id, activity_id) enrollments
 * - optimistic-locking version column mapping on money/edition entities
 */
class SchemaConstraintsIT : IntegrationTestBase() {

    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var enrollmentRepository: EnrollmentRepository
    @Autowired private lateinit var enrollmentSubmissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var invoiceRepository: InvoiceRepository

    private lateinit var activity: Activity
    private lateinit var parent: Parent
    private lateinit var athlete: Athlete
    private lateinit var submission: EnrollmentSubmission

    @BeforeEach
    fun setup() {
        enrollmentRepository.deleteAll()
        enrollmentSubmissionRepository.deleteAll()
        invoiceRepository.deleteAll()

        activity = activityRepository.save(
            Activity(
                sport = "Futsal",
                level = "PETIZES",
                season = "2026/2027",
                price = BigDecimal("27.00"),
                location = "Pavilhão",
                program = "ADCCA",
            ),
        )
        parent = parentRepository.save(
            Parent(
                name = "Schema Test Parent",
                email = "schema-${System.nanoTime()}@test.com",
                phone = "912000009",
                relation = ParentRelation.PAI,
            ),
        )
        athlete = athleteRepository.save(
            Athlete(
                name = "Schema Test Athlete",
                birthDate = LocalDate.of(2016, 3, 15),
                gender = Gender.M,
                parent = parent,
            ),
        )
        submission = enrollmentSubmissionRepository.save(
            EnrollmentSubmission(
                athlete = athlete,
                parent = parent,
                season = "2026/2027",
                consentCancel = true,
                consentData = true,
            ),
        )
    }

    @Test
    fun `duplicate active enrollment for same athlete and activity is rejected`() {
        enrollmentRepository.saveAndFlush(
            Enrollment(submission = submission, athlete = athlete, activity = activity, status = EnrollmentStatus.ACTIVE),
        )
        assertThrows(DataIntegrityViolationException::class.java) {
            enrollmentRepository.saveAndFlush(
                Enrollment(submission = submission, athlete = athlete, activity = activity, status = EnrollmentStatus.ACTIVE),
            )
        }
    }

    @Test
    fun `re-enrolling is allowed after previous enrollment is cancelled`() {
        val first = enrollmentRepository.saveAndFlush(
            Enrollment(submission = submission, athlete = athlete, activity = activity, status = EnrollmentStatus.ACTIVE),
        )
        first.status = EnrollmentStatus.CANCELLED
        enrollmentRepository.saveAndFlush(first)

        // A cancelled row must not block a fresh active enrollment for the same athlete+activity.
        val second = enrollmentRepository.saveAndFlush(
            Enrollment(submission = submission, athlete = athlete, activity = activity, status = EnrollmentStatus.ACTIVE),
        )
        assertNotNull(second.id)
    }

    @Test
    fun `duplicate invoice for same parent and reference month is rejected`() {
        invoiceRepository.saveAndFlush(
            Invoice(parent = parent, referenceMonth = "2026-09", grossAmount = BigDecimal.TEN, netAmount = BigDecimal.TEN),
        )
        assertThrows(DataIntegrityViolationException::class.java) {
            invoiceRepository.saveAndFlush(
                Invoice(parent = parent, referenceMonth = "2026-09", grossAmount = BigDecimal.ONE, netAmount = BigDecimal.ONE),
            )
        }
    }

    @Test
    fun `version column starts at zero and increments on update`() {
        val saved = activityRepository.saveAndFlush(activity)
        assertEquals(0L, saved.version)

        saved.note = "changed"
        val updated = activityRepository.saveAndFlush(saved)
        assertEquals(1L, updated.version)
    }

    @Test
    fun `enrollment persists effective start date and optional join-month percentage`() {
        val saved = enrollmentRepository.saveAndFlush(
            Enrollment(
                submission = submission,
                athlete = athlete,
                activity = activity,
                effectiveStartDate = LocalDate.of(2026, 9, 15),
                status = EnrollmentStatus.ACTIVE,
                joinMonthFeePercentage = 50,
            ),
        )
        val reloaded = enrollmentRepository.findById(saved.id!!).orElseThrow()
        assertEquals(LocalDate.of(2026, 9, 15), reloaded.effectiveStartDate)
        assertEquals(50, reloaded.joinMonthFeePercentage)
    }

    @Test
    fun `join-month percentage outside 0 to 100 is rejected by the database`() {
        assertThrows(DataIntegrityViolationException::class.java) {
            enrollmentRepository.saveAndFlush(
                Enrollment(
                    submission = submission,
                    athlete = athlete,
                    activity = activity,
                    effectiveStartDate = LocalDate.of(2026, 9, 1),
                    status = EnrollmentStatus.ACTIVE,
                    joinMonthFeePercentage = 150,
                ),
            )
        }
    }
}
