package pt.adcca.service.athleteactivities

import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.junit.jupiter.MockitoSettings
import org.mockito.kotlin.any
import org.mockito.kotlin.eq
import org.mockito.kotlin.whenever
import org.mockito.quality.Strictness
import pt.adcca.TestClock
import pt.adcca.controller.dto.ActivityChangeCost
import pt.adcca.controller.dto.FirstMonthCharge
import pt.adcca.controller.dto.FixedFee
import pt.adcca.model.Activity
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Invoice
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.InvoiceLineItemRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.service.CoachChildRule
import pt.adcca.service.FeeSuspensionService
import pt.adcca.service.MonthlyFeeService
import pt.adcca.service.SettingsService

/** The real fee rules, on fixed dates; the invoices already issued are stubbed. The payment day is the 8th. */
@ExtendWith(MockitoExtension::class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ActivityChangePricingTest {

    @Mock private lateinit var athleteRepository: AthleteRepository
    @Mock private lateinit var enrollmentRepository: EnrollmentRepository
    @Mock private lateinit var coachChildRule: CoachChildRule
    @Mock private lateinit var suspensions: FeeSuspensionService
    @Mock private lateinit var settingsService: SettingsService
    @Mock private lateinit var lineItems: InvoiceLineItemRepository
    @Mock private lateinit var invoices: InvoiceRepository

    private val parent = Parent(name = "Carla", email = "c@test.com", relation = ParentRelation.MAE)
        .apply { id = UUID.randomUUID() }
    private val athlete =
        Athlete(name = "Martim", birthDate = LocalDate.of(2015, 4, 2), gender = Gender.M, parent = parent)
            .apply { id = UUID.randomUUID() }
    private val submission = EnrollmentSubmission(athlete = athlete, parent = parent, season = SEASON)

    @BeforeEach
    fun setUp() {
        whenever(settingsService.getSettings()).thenReturn(AssociationSettings(multiActivityDiscount = BigDecimal.ZERO))
        whenever(athleteRepository.findByParentIdAndDeletedAtIsNull(parent.id!!)).thenReturn(listOf(athlete))
        whenever(lineItems.sumSeasonCharge(any(), any(), any())).thenReturn(BigDecimal.ZERO)
    }

    @Test
    fun `a new activity after the payment day pays its share of the month, billed today`() {
        val futsal = enrolled(activity("Futsal", "25.00", insurance = "10.00"))
        charged(LineItemType.INSURANCE, "10.00")

        val cost = costOfAdding(activity("Voleibol", "20.00", insurance = "10.00"), on = "2026-12-15", futsal)

        assertThat(cost.monthlyBefore).isEqualByComparingTo("25.00")
        assertThat(cost.monthlyAfter).isEqualByComparingTo("45.00")
        assertThat(cost.firstMonth).isEqualTo(FirstMonthCharge("2026-12", BigDecimal("10.00"), 50))
        assertThat(cost.invoicedToday).isTrue()
        assertThat(cost.initialFees).isEqualByComparingTo("0.00")
    }

    @Test
    fun `before the payment day the month's own invoice carries it, with the dearer insurance's difference`() {
        val futsal = enrolled(activity("Futsal", "25.00", insurance = "10.00"))
        charged(LineItemType.INSURANCE, "10.00")

        val cost = costOfAdding(activity("Voleibol", "20.00", insurance = "18.00"), on = "2026-12-05", futsal)

        assertThat(cost.firstMonth).isEqualTo(FirstMonthCharge("2026-12", BigDecimal("20.00"), 100))
        assertThat(cost.initialFees).isEqualByComparingTo("8.00")
        assertThat(cost.invoicedToday).isFalse()
    }

    @Test
    fun `joining at the end of the month starts the next one, but the insurance is billed today`() {
        val cost = costOfAdding(activity("Voleibol", "20.00", insurance = "10.00"), on = "2026-12-30")

        assertThat(cost.monthlyBefore).isEqualByComparingTo("0.00")
        assertThat(cost.firstMonth).isEqualTo(FirstMonthCharge("2027-01", BigDecimal("20.00"), 100))
        assertThat(cost.billedFrom).isEqualTo("2027-01")
        assertThat(cost.initialFees).isEqualByComparingTo("10.00")
        assertThat(cost.invoicedToday).isTrue()

        val nothingNow = costOfAdding(activity("Voleibol", "20.00"), on = "2026-12-30")
        assertThat(nothingNow.invoicedToday).isFalse()
    }

    @Test
    fun `an activity of the next season is billed from September, and leaves this season's fee out`() {
        val futsal = enrolled(activity("Futsal", "25.00"))

        val cost = costOfAdding(activity("Futsal", "28.00", season = "2027/2028"), on = "2027-05-15", futsal)

        assertThat(cost.monthlyBefore).isEqualByComparingTo("0.00")
        assertThat(cost.monthlyAfter).isEqualByComparingTo("28.00")
        assertThat(cost.billedFrom).isEqualTo("2027-09")
        assertThat(cost.invoicedToday).isFalse()
    }

    @Test
    fun `last season's activity earns no discount for this season's`() {
        // A second activity would make it free, insurance included.
        whenever(settingsService.getSettings())
            .thenReturn(AssociationSettings(multiActivityDiscount = BigDecimal("100")))
        val last = enrolled(activity("Futsal", "25.00", season = "2025/2026"))

        val cost = costOfAdding(activity("Futsal", "28.00", insurance = "10.00"), on = "2026-12-03", last)

        assertThat(cost.monthlyBefore).isEqualByComparingTo("0.00")
        assertThat(cost.monthlyAfter).isEqualByComparingTo("28.00")
        assertThat(cost.firstMonth).isEqualTo(FirstMonthCharge("2026-12", BigDecimal("28.00"), 100))
        assertThat(cost.initialFees).isEqualByComparingTo("10.00")
    }

    @Test
    fun `when the season has no month left nothing is billed`() {
        val cost = costOfAdding(activity("Voleibol", "20.00"), on = "2027-06-25")

        assertThat(cost.billedFrom).isNull()
        assertThat(cost.firstMonth).isNull()
        assertThat(cost.invoicedToday).isFalse()
    }

    @Test
    fun `a waiting list costs nothing yet`() {
        val futsal = enrolled(activity("Futsal", "25.00"))
        val plan = ActivityChangePlan(athlete, activity("Voleibol", "20.00"), waitlisted = true)

        val cost = pricing("2026-12-15", futsal).costOf(plan)

        assertThat(cost).isEqualTo(ActivityChangeCost(BigDecimal("25.00"), BigDecimal("25.00")))
    }

    @Test
    fun `an athlete with a fixed fee pays nothing more for a second activity, and all of it for the first`() {
        athlete.feeOverrideAmount = BigDecimal("15.00")
        val volleyball = activity("Voleibol", "20.00")

        val second = costOfAdding(volleyball, on = "2026-12-15", enrolled(activity("Futsal", "25.00")))
        assertThat(second.fixedFee).isEqualTo(FixedFee.ATHLETE)
        assertThat(second.monthlyBefore).isEqualByComparingTo("15.00")
        assertThat(second.monthlyAfter).isEqualByComparingTo("15.00")
        assertThat(second.firstMonth).isNull()
        assertThat(second.invoicedToday).isFalse()

        val first = costOfAdding(volleyball, on = "2026-12-15")
        assertThat(first.monthlyBefore).isEqualByComparingTo("0.00")
        assertThat(first.firstMonth).isEqualTo(FirstMonthCharge("2026-12", BigDecimal("15.00"), 100))
        assertThat(first.invoicedToday).isTrue()

        whenever(lineItems.fixedFeesBilledFor(parent.id!!, "2026-12")).thenReturn(listOf(athlete.id!!))
        val again = costOfAdding(volleyball, on = "2026-12-15")
        assertThat(again.billedFrom).isEqualTo("2027-01")
        assertThat(again.invoicedToday).isFalse()
    }

    @Test
    fun `suspended fees are said, and nothing is billed for now`() {
        whenever(suspensions.isParentSuspended(eq(parent.id!!), any())).thenReturn(true)

        val cost = costOfAdding(activity("Voleibol", "20.00", insurance = "10.00"), on = "2026-12-15")

        assertThat(cost.suspended).isTrue()
        assertThat(cost.monthlyAfter).isEqualByComparingTo("20.00")
        assertThat(cost.firstMonth).isNull()
        assertThat(cost.invoicedToday).isFalse()
    }

    @Test
    fun `changing an activity already billed this month starts the new value with the next invoice`() {
        val futsal = enrolled(activity("Futsal", "25.00"))
        whenever(lineItems.enrollmentsBilledFor(parent.id!!, "2026-12")).thenReturn(listOf(futsal.id!!))

        val cost = costOfMoving(futsal, activity("Futsal", "30.00", level = "Iniciados"), on = "2026-12-15")

        assertThat(cost.monthlyBefore).isEqualByComparingTo("25.00")
        assertThat(cost.monthlyAfter).isEqualByComparingTo("30.00")
        assertThat(cost.billedFrom).isEqualTo("2027-01")
        assertThat(cost.alreadyBilledMonth).isEqualTo("2026-12")
        assertThat(cost.firstMonth).isNull()
        assertThat(cost.invoicedToday).isFalse()
    }

    @Test
    fun `changing one not billed yet this month starts now, unless the family's invoice has gone`() {
        val futsal = enrolled(activity("Futsal", "25.00"))
        val target = activity("Futsal", "30.00", level = "Iniciados")

        assertThat(costOfMoving(futsal, target, on = "2026-12-03").billedFrom).isEqualTo("2026-12")

        whenever(invoices.findLiveRegular(parent.id!!, "2026-12")).thenReturn(
            Invoice(
                parent = parent,
                referenceMonth = "2026-12",
                grossAmount = BigDecimal.TEN,
                netAmount = BigDecimal.TEN,
            ),
        )
        val afterTheRun = costOfMoving(futsal, target, on = "2026-12-15")
        assertThat(afterTheRun.billedFrom).isEqualTo("2027-01")
        assertThat(afterTheRun.alreadyBilledMonth).isNull()
    }

    @Test
    fun `a fee fixed for the activity goes with the enrolment`() {
        val futsal = enrolled(activity("Futsal", "25.00")).apply { feeOverrideAmount = BigDecimal("12.00") }

        val cost = costOfMoving(futsal, activity("Voleibol", "30.00"), on = "2026-12-15")

        assertThat(cost.fixedFee).isEqualTo(FixedFee.ACTIVITY)
        assertThat(cost.monthlyBefore).isEqualByComparingTo("12.00")
        assertThat(cost.monthlyAfter).isEqualByComparingTo("12.00")
    }

    @Test
    fun `leaving an activity shows the fee with and without it`() {
        val futsal = enrolled(activity("Futsal", "25.00"))
        val volleyball = enrolled(activity("Voleibol", "20.00"))

        val (with, without) = pricing("2026-12-15", futsal, volleyball).withAndWithout(volleyball)
        assertThat(with).isEqualByComparingTo("45.00")
        assertThat(without).isEqualByComparingTo("25.00")

        assertThat(pricing("2026-12-15", futsal).withAndWithout(futsal).second).isEqualByComparingTo("0.00")
    }

    private fun costOfAdding(target: Activity, on: String, vararg active: Enrollment): ActivityChangeCost =
        pricing(on, *active).costOf(planActivityChange(athlete, target, null, active.toList(), waitlisted = false))

    private fun costOfMoving(current: Enrollment, target: Activity, on: String): ActivityChangeCost =
        pricing(on, current).costOf(planActivityChange(athlete, target, current, listOf(current), waitlisted = false))

    private fun pricing(on: String, vararg active: Enrollment): ActivityChangePricing {
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(active.toList())
        val fees = MonthlyFeeService(athleteRepository, enrollmentRepository, coachChildRule, suspensions)
        val clock = TestClock(LocalDate.parse(on))
        return ActivityChangePricing(fees, settingsService, suspensions, lineItems, invoices, clock)
    }

    private fun charged(type: LineItemType, amount: String) {
        whenever(lineItems.sumSeasonCharge(athlete.id!!, SEASON, type)).thenReturn(BigDecimal(amount))
    }

    private fun activity(
        sport: String,
        price: String,
        level: String = "Infantis",
        season: String = SEASON,
        insurance: String? = null,
    ) = Activity(
        sport = sport,
        level = level,
        season = season,
        price = BigDecimal(price),
        location = "Pavilhão",
        insuranceFee = insurance?.let(::BigDecimal),
    ).apply { id = UUID.randomUUID() }

    private fun enrolled(activity: Activity) = Enrollment(
        submission = submission,
        athlete = athlete,
        activity = activity,
        effectiveStartDate = LocalDate.of(2026, 9, 1),
        status = EnrollmentStatus.ACTIVE,
    ).apply { id = UUID.randomUUID() }

    private companion object {
        const val SEASON = "2026/2027"
    }
}
