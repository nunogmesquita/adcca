package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import pt.adcca.IntegrationTestBase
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

/**
 * Verifies deleteAthlete soft-deletes (the critical-path bug fix): an enrolled athlete can be
 * deleted without a FK violation, keeps its enrollment, and drops out of the active list.
 */
class AthleteSoftDeleteIT : IntegrationTestBase() {

    @Autowired private lateinit var athleteService: AthleteService
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var enrollmentRepository: EnrollmentRepository
    @Autowired private lateinit var enrollmentSubmissionRepository: EnrollmentSubmissionRepository

    @Test
    fun `soft-deletes an enrolled athlete without losing the enrollment`() {
        val parent = parentRepository.saveAndFlush(
            Parent(name = "P", email = "soft-del-${System.nanoTime()}@test.com", relation = ParentRelation.PAI),
        )
        val athlete = athleteRepository.saveAndFlush(
            Athlete(name = "Archive Me", birthDate = LocalDate.of(2015, 1, 1), gender = Gender.M, parent = parent),
        )
        val activity = activityRepository.saveAndFlush(
            Activity(
                sport = "Futsal",
                level = "B${System.nanoTime()}",
                season = "2026/2027",
                price = BigDecimal("30.00"),
                location = "Pavilhão",
            ),
        )
        val submission = enrollmentSubmissionRepository.saveAndFlush(
            EnrollmentSubmission(athlete = athlete, parent = parent, season = "2026/2027", consentCancel = true, consentData = true),
        )
        val enrollment = enrollmentRepository.saveAndFlush(
            Enrollment(submission = submission, athlete = athlete, activity = activity, status = EnrollmentStatus.ACTIVE),
        )

        athleteService.deleteAthlete(athlete.id!!)

        val reloaded = athleteRepository.findById(athlete.id!!).orElseThrow()
        assertNotNull(reloaded.deletedAt)
        // Enrollment survives.
        assertTrue(enrollmentRepository.findById(enrollment.id!!).isPresent)
        // Excluded from the active list.
        assertEquals(false, athleteRepository.findAllActive().map { it.id }.contains(athlete.id))
    }
}
