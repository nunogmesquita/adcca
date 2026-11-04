package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import pt.adcca.IntegrationTestBase
import pt.adcca.controller.dto.ActivitySelectionRequest
import pt.adcca.controller.dto.AddActivityRequest
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository

/** Swapping to a full activity keeps the old one until the new one has a place. */
class ActivitySwapIT : IntegrationTestBase() {

    @Autowired private lateinit var enrollmentService: EnrollmentService
    @Autowired private lateinit var cancellationService: EnrollmentCancellationService
    @Autowired private lateinit var previewService: ChangePreviewService
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var enrollmentRepository: EnrollmentRepository
    @Autowired private lateinit var seasonRepository: SeasonRepository

    private val season = "2026/2027"

    @BeforeEach
    fun activeSeason() {
        seasonRepository.saveAndFlush(Season(name = season, isActive = true))
    }

    @Test
    fun `a swap to a full activity keeps the old one until the new one has a place`() {
        val (current, full, blocker) = setUpSwap()
        val child = current.athlete

        enrollmentService.addActivities(swap(child, cancelAnyway = false))

        val kept = enrollmentRepository.findById(current.id!!).get()
        val waiting = enrollmentRepository.findByAthleteId(child.id!!).single { it.activity.id == full.id }
        assertThat(kept.status).isEqualTo(EnrollmentStatus.ACTIVE)
        assertThat(waiting.status).isEqualTo(EnrollmentStatus.WAITLISTED)
        assertThat(kept.replacedByEnrollmentId).isEqualTo(waiting.id)

        cancellationService.cancel(blocker)

        assertThat(enrollmentRepository.findById(waiting.id!!).get().status).isEqualTo(EnrollmentStatus.ACTIVE)
        assertThat(enrollmentRepository.findById(current.id!!).get().status).isEqualTo(EnrollmentStatus.CANCELLED)
    }

    @Test
    fun `the parent may cancel the old activity anyway`() {
        val (current, _, _) = setUpSwap()

        enrollmentService.addActivities(swap(current.athlete, cancelAnyway = true))

        assertThat(enrollmentRepository.findById(current.id!!).get().status).isEqualTo(EnrollmentStatus.CANCELLED)
    }

    @Test
    fun `the preview shows the new monthly fee, the full activity and the enrolment fee increase`() {
        val (current, full, _) = setUpSwap()
        val open = activity("Futsal", "Sub-13", BigDecimal("35.00"), fee = BigDecimal("25.00"))

        val preview = previewService.preview(
            current.athlete.id!!,
            selections = listOf(ActivitySelectionRequest(open.sport, open.level), ActivitySelectionRequest(full.sport, full.level)),
            removals = listOf(ActivitySelectionRequest(current.activity.sport, current.activity.level)),
            today = LocalDate.of(2026, 11, 15),
        )

        assertThat(preview.monthlyBefore).isEqualByComparingTo("30.00")
        assertThat(preview.monthlyAfter).isEqualByComparingTo("35.00")
        assertThat(preview.joinMonthPercentage).isEqualTo(50)
        assertThat(preview.enrollmentFeeIncrease).isEqualByComparingTo("15.00")
        assertThat(preview.waitlisted).containsExactly("Voleibol Minis")
    }

    /** The child is in Futsal Sub-11; Voleibol Minis has one place, taken by another child. */
    private fun setUpSwap(): Triple<Enrollment, Activity, Enrollment> {
        val parent = parentRepository.saveAndFlush(
            Parent(name = "Ana", email = "swap-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
        )
        val child = athlete(parent, "Tomás")
        val other = athlete(parent, "Rui")
        val current = activity("Futsal", "Sub-11", BigDecimal("30.00"), fee = BigDecimal("10.00"))
        val full = activity("Voleibol", "Minis", BigDecimal("25.00"), max = 1)
        val enrolled = enroll(parent, child, current)
        val blocker = enroll(parent, other, full)
        return Triple(enrolled, full, blocker)
    }

    private fun swap(child: Athlete, cancelAnyway: Boolean) = AddActivityRequest(
        athleteId = child.id!!,
        selections = listOf(ActivitySelectionRequest("Voleibol", "Minis")),
        removals = listOf(ActivitySelectionRequest("Futsal", "Sub-11")),
        cancelRemovalsIfWaitlisted = cancelAnyway,
    )

    private fun athlete(parent: Parent, name: String): Athlete = athleteRepository.saveAndFlush(
        Athlete(name = name, birthDate = LocalDate.of(2016, 3, 3), gender = Gender.M, parent = parent),
    )

    private fun activity(
        sport: String,
        level: String,
        price: BigDecimal,
        fee: BigDecimal? = null,
        max: Int? = null,
    ): Activity = activityRepository.saveAndFlush(
        Activity(
            sport = sport,
            level = level,
            season = season,
            price = price,
            location = "Pavilhão",
            annualEnrollmentFee = fee,
            maxAthletes = max,
            waitlistEnabled = max != null,
            birthYears = listOf(2016),
        ),
    )

    private fun enroll(parent: Parent, athlete: Athlete, activity: Activity): Enrollment {
        val submission = submissionRepository.saveAndFlush(
            EnrollmentSubmission(athlete = athlete, parent = parent, season = season, consentCancel = true, consentData = true),
        )
        return enrollmentRepository.saveAndFlush(
            Enrollment(submission = submission, athlete = athlete, activity = activity, status = EnrollmentStatus.ACTIVE),
        )
    }
}
