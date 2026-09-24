package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import pt.adcca.IntegrationTestBase
import pt.adcca.error.BadRequestException
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.TeamAthleteRepository
import pt.adcca.repository.TeamRepository
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID

class ReassignEnrollmentIT : IntegrationTestBase() {

    @Autowired private lateinit var service: AdminEnrollmentService
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var enrollmentRepository: EnrollmentRepository
    @Autowired private lateinit var enrollmentSubmissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var teamAthleteRepository: TeamAthleteRepository

    private fun parent() = parentRepository.saveAndFlush(
        Parent(name = "P", email = "reassign-${System.nanoTime()}@test.com", relation = ParentRelation.PAI),
    )

    private fun athlete(name: String) = athleteRepository.saveAndFlush(
        Athlete(name = name, birthDate = LocalDate.of(2015, 1, 1), gender = Gender.M, parent = parent()),
    )

    private fun activity() = activityRepository.saveAndFlush(
        Activity(
            sport = "Futsal",
            level = "B${System.nanoTime()}",
            season = "2026/2027",
            price = BigDecimal("30.00"),
            location = "Pavilhão",
        ),
    )

    private fun enroll(athlete: Athlete, activity: Activity): Enrollment {
        val submission = enrollmentSubmissionRepository.saveAndFlush(
            EnrollmentSubmission(athlete = athlete, parent = athlete.parent, season = activity.season, consentCancel = true, consentData = true),
        )
        return enrollmentRepository.saveAndFlush(
            Enrollment(submission = submission, athlete = athlete, activity = activity, status = EnrollmentStatus.ACTIVE),
        )
    }

    private fun team(activity: Activity): Team = teamRepository.saveAndFlush(Team(name = "T${System.nanoTime()}", activity = activity))

    private fun seat(team: Team, athlete: Athlete, jersey: Int?) = teamAthleteRepository.saveAndFlush(
        TeamAthlete(id = TeamAthleteId(teamId = team.id!!, athleteId = athlete.id!!), team = team, athlete = athlete, jerseyNumber = jersey),
    )

    @Test
    fun `moves enrollment and team seat to target athlete`() {
        val activity = activity()
        val dup = athlete("Dup${System.nanoTime()}")
        val canonical = athlete("Canonical${System.nanoTime()}")
        val enrollment = enroll(dup, activity)
        val t = team(activity)
        seat(t, dup, jersey = 7)

        service.reassignEnrollment(enrollment.id!!, canonical.id!!)

        assertEquals(canonical.id, enrollmentRepository.findById(enrollment.id!!).orElseThrow().athlete.id)
        // Seat moved: canonical on team with jersey, dup off.
        assertTrue(teamAthleteRepository.existsByIdTeamIdAndIdAthleteId(t.id!!, canonical.id!!))
        assertFalse(teamAthleteRepository.existsByIdTeamIdAndIdAthleteId(t.id!!, dup.id!!))
        val movedSeat = teamAthleteRepository.findById(TeamAthleteId(teamId = t.id!!, athleteId = canonical.id!!)).orElseThrow()
        assertEquals(7, movedSeat.jerseyNumber)
    }

    @Test
    fun `rejects when target already enrolled in same activity`() {
        val activity = activity()
        val dup = athlete("Dup2${System.nanoTime()}")
        val canonical = athlete("Canonical2${System.nanoTime()}")
        val enrollment = enroll(dup, activity)
        enroll(canonical, activity) // target already active in same activity

        assertThrows(BadRequestException::class.java) {
            service.reassignEnrollment(enrollment.id!!, canonical.id!!)
        }
    }

    @Test
    fun `does not duplicate seat when target already on team`() {
        val activity = activity()
        val dup = athlete("Dup3${System.nanoTime()}")
        val canonical = athlete("Canonical3${System.nanoTime()}")
        val enrollment = enroll(dup, activity)
        val t = team(activity)
        seat(t, dup, jersey = 9)
        seat(t, canonical, jersey = 3) // canonical already on the team

        service.reassignEnrollment(enrollment.id!!, canonical.id!!)

        // dup seat removed, canonical keeps its original seat (jersey 3, not overwritten).
        assertFalse(teamAthleteRepository.existsByIdTeamIdAndIdAthleteId(t.id!!, dup.id!!))
        val seat = teamAthleteRepository.findById(TeamAthleteId(teamId = t.id!!, athleteId = canonical.id!!)).orElseThrow()
        assertEquals(3, seat.jerseyNumber)
    }

    @Test
    fun `rejects reassigning to same athlete`() {
        val activity = activity()
        val a = athlete("Same${System.nanoTime()}")
        val enrollment = enroll(a, activity)

        assertThrows(BadRequestException::class.java) {
            service.reassignEnrollment(enrollment.id!!, a.id!!)
        }
    }
}
