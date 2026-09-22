package pt.adcca

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.transaction.support.TransactionTemplate
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import java.math.BigDecimal
import java.time.LocalDate
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

/**
 * Verifies that the pessimistic activity-row lock added to enrollment capacity resolution serializes
 * concurrent enrollments so a maxAthletes=1 activity never exceeds capacity. Exercises the exact
 * critical section the services use: lock activity -> count ACTIVE -> decide -> insert.
 */
class EnrollmentConcurrencyIT : IntegrationTestBase() {

    @Autowired private lateinit var transactionManager: org.springframework.transaction.PlatformTransactionManager
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var enrollmentRepository: EnrollmentRepository
    @Autowired private lateinit var enrollmentSubmissionRepository: EnrollmentSubmissionRepository

    private lateinit var activity: Activity
    private lateinit var parent: Parent

    @BeforeEach
    fun setup() {
        enrollmentRepository.deleteAll()
        enrollmentSubmissionRepository.deleteAll()

        activity = activityRepository.save(
            Activity(
                sport = "Futsal",
                level = "PETIZES",
                season = "2026/2027",
                price = BigDecimal("27.00"),
                location = "Pavilhão",
                program = "ADCCA",
                maxAthletes = 1,
                waitlistEnabled = true,
            ),
        )
        parent = parentRepository.save(
            Parent(
                name = "Concurrency Parent",
                email = "conc-${System.nanoTime()}@test.com",
                phone = "912000010",
                relation = ParentRelation.PAI,
            ),
        )
    }

    @Test
    fun `concurrent enrollments into a one-seat activity yield exactly one ACTIVE`() {
        val athleteA = createAthlete("A")
        val athleteB = createAthlete("B")

        val start = CountDownLatch(1)
        val pool = Executors.newFixedThreadPool(2)
        try {
            val f1 = pool.submit { start.await(); enrollLikeService(athleteA) }
            val f2 = pool.submit { start.await(); enrollLikeService(athleteB) }
            start.countDown()
            f1.get(30, TimeUnit.SECONDS)
            f2.get(30, TimeUnit.SECONDS)
        } finally {
            pool.shutdownNow()
        }

        val statuses = enrollmentRepository.findByActivityId(activity.id!!).map { it.status }
        assertEquals(1, statuses.count { it == EnrollmentStatus.ACTIVE }, "exactly one ACTIVE seat")
        assertEquals(1, statuses.count { it == EnrollmentStatus.WAITLISTED }, "second is waitlisted")
    }

    /**
     * Mirrors the service critical section: within a transaction, lock the activity row, count
     * confirmed seats, and insert ACTIVE if a seat is free else WAITLISTED.
     */
    private fun enrollLikeService(athlete: Athlete) {
        val tx = TransactionTemplate(transactionManager)
        tx.execute {
            activityRepository.findByIdForUpdate(activity.id!!)
            val confirmed = enrollmentRepository.countByActivityIdAndStatus(activity.id!!, EnrollmentStatus.ACTIVE)
            val status = if (confirmed < 1L) EnrollmentStatus.ACTIVE else EnrollmentStatus.WAITLISTED

            val submission = enrollmentSubmissionRepository.save(
                EnrollmentSubmission(
                    athlete = athlete,
                    parent = parent,
                    season = "2026/2027",
                    consentCancel = true,
                    consentData = true,
                ),
            )
            enrollmentRepository.save(
                Enrollment(submission = submission, athlete = athlete, activity = activity, status = status),
            )
        }
    }

    private fun createAthlete(suffix: String): Athlete =
        athleteRepository.save(
            Athlete(
                name = "Concurrency Athlete $suffix",
                birthDate = LocalDate.of(2016, 3, 15),
                gender = Gender.M,
                parent = parent,
            ),
        )
}
