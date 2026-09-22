package pt.adcca.repository

import org.junit.jupiter.api.Assertions.assertEquals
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
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull

class AthleteRepositoryIT : IntegrationTestBase() {

    @Autowired
    private lateinit var activityRepository: ActivityRepository

    @Autowired
    private lateinit var athleteRepository: AthleteRepository

    @Autowired
    private lateinit var enrollmentRepository: EnrollmentRepository

    @Autowired
    private lateinit var enrollmentSubmissionRepository: EnrollmentSubmissionRepository

    @Autowired
    private lateinit var parentRepository: ParentRepository

    @Test
    fun `findBirthdayAthletesWithActiveEnrollment returns only active athletes in the season`() {
        val suffix = System.nanoTime()
        val season = "BD$suffix"
        val birthday = LocalDate.of(2014, 8, 4)
        val targetActivity = createActivity(season)
        val otherSeasonActivity = createActivity("OD$suffix")
        val activeAthlete = createAthlete("Active", birthday)
        val cancelledAthlete = createAthlete("Cancelled", birthday)
        val otherSeasonAthlete = createAthlete("Other season", birthday)
        val differentBirthdayAthlete = createAthlete("Different birthday", LocalDate.of(2014, 8, 5))

        createEnrollment(activeAthlete, targetActivity, EnrollmentStatus.ACTIVE)
        createEnrollment(cancelledAthlete, targetActivity, EnrollmentStatus.CANCELLED)
        createEnrollment(otherSeasonAthlete, otherSeasonActivity, EnrollmentStatus.ACTIVE)
        createEnrollment(differentBirthdayAthlete, targetActivity, EnrollmentStatus.ACTIVE)

        val result = athleteRepository.findBirthdayAthletesWithActiveEnrollment(8, 4, season)

        assertEquals(setOf(activeAthlete.id), result.map { it.id }.toSet())
        assertEquals(activeAthlete.parent.email, result.single().parent.email)
    }

    @Test
    fun `findAllActive excludes archived athletes`() {
        val active = createAthlete("Active${System.nanoTime()}", LocalDate.of(2015, 1, 1))
        val archived = createAthlete("Archived${System.nanoTime()}", LocalDate.of(2015, 1, 1))
        archived.deletedAt = Instant.now()
        athleteRepository.saveAndFlush(archived)

        val ids = athleteRepository.findAllActive().map { it.id }.toSet()

        assertEquals(true, active.id in ids)
        assertEquals(false, archived.id in ids)
    }

    @Test
    fun `findActiveById returns empty for archived athlete`() {
        val archived = createAthlete("Archived${System.nanoTime()}", LocalDate.of(2015, 1, 1))
        archived.deletedAt = Instant.now()
        athleteRepository.saveAndFlush(archived)

        assertEquals(true, athleteRepository.findActiveById(archived.id!!).isEmpty)
        assertEquals(true, athleteRepository.findById(archived.id!!).isPresent)
    }

    @Test
    fun `searchByNameActive excludes archived athletes`() {
        val name = "Zephyr${System.nanoTime()}"
        val active = createAthlete(name, LocalDate.of(2015, 1, 1))
        val archived = createAthlete(name, LocalDate.of(2015, 1, 1))
        archived.deletedAt = Instant.now()
        athleteRepository.saveAndFlush(archived)

        val ids = athleteRepository.searchByNameActive(name).map { it.id }.toSet()

        assertEquals(true, active.id in ids)
        assertEquals(false, archived.id in ids)
    }

    @Test
    fun `findActiveOrWaitlistedByAthleteIdAndSeason returns active and waitlisted only`() {
        val suffix = System.nanoTime()
        val season = "S$suffix"
        val athlete = createAthlete("Mixed$suffix", LocalDate.of(2015, 1, 1))
        val actAct = createActivity(season)
        val actWait = createActivity(season)
        val actCancel = createActivity(season)
        createEnrollment(athlete, actAct, EnrollmentStatus.ACTIVE)
        createEnrollment(athlete, actWait, EnrollmentStatus.WAITLISTED)
        createEnrollment(athlete, actCancel, EnrollmentStatus.CANCELLED)

        val result = enrollmentRepository.findActiveOrWaitlistedByAthleteIdAndSeason(athlete.id!!, season)

        assertEquals(setOf(actAct.id, actWait.id), result.map { it.activity.id }.toSet())
    }

    @Test
    fun `athlete persists with null deletedAt by default and can be archived`() {
        val athlete = createAthlete("Archivable", LocalDate.of(2015, 1, 1))
        assertNull(athlete.deletedAt)

        athlete.deletedAt = Instant.now()
        athleteRepository.saveAndFlush(athlete)

        val reloaded = athleteRepository.findById(athlete.id!!).orElseThrow()
        assertNotNull(reloaded.deletedAt)
    }

    private fun createActivity(season: String): Activity = activityRepository.saveAndFlush(
        Activity(
            sport = "Futsal",
            level = "B${System.nanoTime()}",
            season = season,
            price = BigDecimal("30.00"),
            location = "Pavilhão",
        ),
    )

    private fun createAthlete(name: String, birthDate: LocalDate): Athlete {
        val parent = parentRepository.saveAndFlush(
            Parent(
                name = "$name parent",
                email = "birthday-${System.nanoTime()}@example.com",
                relation = ParentRelation.MAE,
            ),
        )
        return athleteRepository.saveAndFlush(
            Athlete(
                name = name,
                birthDate = birthDate,
                gender = Gender.M,
                parent = parent,
            ),
        )
    }

    private fun createEnrollment(athlete: Athlete, activity: Activity, status: EnrollmentStatus) {
        val submission = enrollmentSubmissionRepository.saveAndFlush(
            EnrollmentSubmission(
                athlete = athlete,
                parent = athlete.parent,
                season = activity.season,
                consentCancel = true,
                consentData = true,
            ),
        )
        enrollmentRepository.saveAndFlush(
            Enrollment(
                submission = submission,
                athlete = athlete,
                activity = activity,
                status = status,
            ),
        )
    }
}
