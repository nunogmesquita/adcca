package pt.adcca.controller

import java.util.UUID
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.test.web.servlet.get
import pt.adcca.TeamTestSupport
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Coach
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentOrigin
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Season
import pt.adcca.service.familychanges.SubmissionSnapshot

/** Inscrições shows what parents sent, whatever the club changes on the athlete's page later. */
class SentEnrollmentsIT : TeamTestSupport() {

    private lateinit var futsal: Activity

    @BeforeEach
    fun seed() {
        seasonRepository.saveAndFlush(Season(name = SEASON, isActive = true))
        futsal = activity("Infantis")
    }

    private fun send(origin: EnrollmentOrigin?, copied: Boolean = true): EnrollmentSubmission {
        // Left the activity before, so sending it again is no second place in it.
        val athlete = enrol("Ana Costa", futsal, status = EnrollmentStatus.CANCELLED)
        val submission = EnrollmentSubmission(athlete = athlete, parent = athlete.parent, season = SEASON, origin = origin)
        submission.observations = "Só às terças"
        submission.enrollments.add(
            Enrollment(submission = submission, athlete = athlete, activity = futsal, status = EnrollmentStatus.WAITLISTED),
        )
        if (copied) submission.snapshot = SubmissionSnapshot.of(submission)
        return submissionRepository.saveAndFlush(submission)
    }

    private fun rename(athlete: Athlete) = athleteRepository.saveAndFlush(athlete.apply { name = "Ana Sousa" })

    @Test
    fun `an enrolment stays as it was sent once the athlete changes, and its activities say how they are`() {
        val sent = send(EnrollmentOrigin.PARENT)
        rename(sent.athlete)
        val enrollment = sent.enrollments.single().apply { status = EnrollmentStatus.CANCELLED }
        submissionRepository.saveAndFlush(sent)

        mvc.get("/api/v1/admin/enrollments/${sent.id}") { with(adminJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.athleteId") { value(sent.athlete.id.toString()) }
            jsonPath("$.byClub") { value(false) }
            jsonPath("$.sent.athlete.name") { value("Ana Costa") }
            jsonPath("$.sent.parent.name") { value("Ana Costa Parent") }
            jsonPath("$.sent.activities[0].sport") { value("Futsal") }
            jsonPath("$.sent.activities[0].status") { value("WAITLISTED") }
            jsonPath("$.sent.observations") { value("Só às terças") }
            jsonPath("$.selections[0].enrollmentId") { value(enrollment.id.toString()) }
            jsonPath("$.selections[0].status") { value("CANCELLED") }
        }
    }

    @Test
    fun `one from before copies were kept shows as it is now`() {
        val old = send(origin = null, copied = false)
        rename(old.athlete)

        mvc.get("/api/v1/admin/enrollments/${old.id}") { with(adminJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.byClub") { value(false) }
            jsonPath("$.sent.athlete.name") { value("Ana Sousa") }
            jsonPath("$.sent.activities[0].level") { value("Infantis") }
        }
    }

    @Test
    fun `the season's list tells the club's own from the parents'`() {
        val fromParent = send(EnrollmentOrigin.PARENT)
        val byClub = send(EnrollmentOrigin.CLUB)

        mvc.get("/api/v1/admin/enrollments") { with(adminJwt) }.andExpect {
            status { isOk() }
            jsonPath("$[?(@.id == '${fromParent.id}')].byClub") { value(false) }
            jsonPath("$[?(@.id == '${byClub.id}')].byClub") { value(true) }
        }
    }

    @Test
    fun `the athlete's page tells the club's own from the parent's and shows what the parent wrote`() {
        val fromParent = send(EnrollmentOrigin.PARENT)
        val byClub = send(EnrollmentOrigin.CLUB)

        fun history(of: EnrollmentSubmission) = "$.enrollmentHistory[?(@.submissionId == '${of.id}')]"
        mvc.get("/api/v1/admin/athletes/${fromParent.athlete.id}") { with(adminJwt) }.andExpect {
            status { isOk() }
            jsonPath("${history(fromParent)}.observations") { value("Só às terças") }
            jsonPath("${history(fromParent)}.byClub") { value(false) }
        }
        mvc.get("/api/v1/admin/athletes/${byClub.athlete.id}") { with(adminJwt) }.andExpect {
            jsonPath("${history(byClub)}.byClub") { value(true) }
        }
    }

    @Test
    fun `a coach's view of the athlete leaves out what the parent wrote`() {
        val athlete = enrol("Ana Costa", futsal)
        val submission = submissionRepository.findByAthleteId(athlete.id!!).single()
        submissionRepository.saveAndFlush(submission.apply { observations = "Só às terças" })
        val coach = coachRepository.save(Coach(name = "Coach").apply { cognitoSub = "sent-enrollments-coach-sub" })
        teamOf("Infantis A", futsal, coach, athlete)

        val seen = mvc.get("/api/v1/admin/athletes/${athlete.id}") { with(coachJwt) }
            .andExpect { status { isOk() } }.andReturn().response.contentAsString

        assertThat(seen).contains(athlete.name).doesNotContain("terças")
    }

    @Test
    fun `an unknown enrolment is not found`() {
        mvc.get("/api/v1/admin/enrollments/${UUID.randomUUID()}") { with(adminJwt) }
            .andExpect { status { isNotFound() } }
    }
}
