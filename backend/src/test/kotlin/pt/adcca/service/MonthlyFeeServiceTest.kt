package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import java.time.YearMonth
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
import pt.adcca.model.Activity
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository

@ExtendWith(MockitoExtension::class)
@MockitoSettings(strictness = Strictness.LENIENT)
class MonthlyFeeServiceTest {

    @Mock private lateinit var athleteRepository: AthleteRepository
    @Mock private lateinit var enrollmentRepository: EnrollmentRepository
    @Mock private lateinit var coachChildRule: CoachChildRule
    @Mock private lateinit var feeSuspensionService: FeeSuspensionService

    private lateinit var fees: MonthlyFeeService

    private val settings = AssociationSettings()
    private val parent = Parent(name = "Maria", email = "m@test.com", relation = ParentRelation.MAE)
        .apply { id = UUID.randomUUID() }
    private val athlete = Athlete(name = "Tomás", birthDate = LocalDate.of(2016, 1, 1), gender = Gender.M, parent = parent)
        .apply { id = UUID.randomUUID() }
    private val noDiscount = DiscountContext(activeEnrollmentCount = 1, hasSibling = false, isCoachChild = false)

    @BeforeEach
    fun setUp() {
        fees = MonthlyFeeService(athleteRepository, enrollmentRepository, coachChildRule, feeSuspensionService)
        whenever(athleteRepository.findByParentIdAndDeletedAtIsNull(parent.id!!)).thenReturn(listOf(athlete))
    }

    private fun enrollment(
        price: String,
        start: LocalDate = LocalDate.of(2026, 9, 1),
        status: EnrollmentStatus = EnrollmentStatus.ACTIVE,
        season: String = "2026/2027",
    ): Enrollment {
        val activity = Activity(
            sport = "Futsal",
            level = "PETIZES",
            season = season,
            price = BigDecimal(price),
            location = "Pavilhão",
        ).apply { id = UUID.randomUUID() }
        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = season,
            consentCancel = true,
            consentData = true,
        )
        return Enrollment(submission = submission, athlete = athlete, activity = activity, effectiveStartDate = start, status = status)
            .apply { id = UUID.randomUUID() }
    }

    private fun suspended(enrollment: Enrollment) {
        whenever(feeSuspensionService.isEnrollmentSuspended(eq(enrollment.id!!), any())).thenReturn(true)
    }

    @Test
    fun `the standard fee is each activity at its price less the athlete's discounts`() {
        val fee = fees.standardFee(athlete, listOf(enrollment("30.00"), enrollment("40.00")), settings)

        // Two activities: the multi-activity discount (10%) on each.
        assertThat(fee.activities.map { it.breakdown.totalMonthlyFee }).containsExactly(BigDecimal("27.00"), BigDecimal("36.00"))
        assertThat(fee.total).isEqualByComparingTo("63.00")
        assertThat(fee.isEmpty).isFalse()
    }

    @Test
    fun `the athlete's fixed fee replaces the activities' total, which are still listed`() {
        athlete.feeOverrideAmount = BigDecimal("45.00")

        val fee = fees.standardFee(athlete, listOf(enrollment("30.00"), enrollment("40.00")), settings)

        assertThat(fee.total).isEqualByComparingTo("45.00")
        assertThat(fee.activities).hasSize(2)
    }

    @Test
    fun `the standard fee counts only the athlete's active activities`() {
        val active = enrollment("30.00")
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!))
            .thenReturn(listOf(active, enrollment("40.00", status = EnrollmentStatus.WAITLISTED)))

        val fee = fees.standardFee(athlete, "2026/2027", settings)

        assertThat(fee.activities.map { it.enrollment }).containsExactly(active)
        assertThat(fee.total).isEqualByComparingTo("30.00")
    }

    @Test
    fun `each season has its own fee, with only its own activities counting for the discounts`() {
        val current = enrollment("30.00")
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(
            listOf(
                enrollment("20.00", season = "2025/2026"),
                current,
                enrollment("40.00", status = EnrollmentStatus.CANCELLED),
                enrollment("35.00", season = "2027/2028"),
                enrollment("35.00", season = "2027/2028"),
            ),
        )

        assertThat(fees.activeEnrollments(athlete, "2026/2027")).containsExactly(current)
        assertThat(fees.standardFee(athlete, "2026/2027", settings).total).isEqualByComparingTo("30.00")
        val totals = fees.standardFees(athlete, settings).mapValues { it.value.total }
        assertThat(totals).isEqualTo(
            mapOf(
                "2025/2026" to BigDecimal("20.00"),
                "2026/2027" to BigDecimal("30.00"),
                "2027/2028" to BigDecimal("63.00"),
            ),
        )
    }

    @Test
    fun `a brother or sister earns the discount only with a place in the season billed`() {
        val sibling = Athlete(name = "Ana", birthDate = LocalDate.of(2018, 1, 1), gender = Gender.F, parent = parent)
            .apply { id = UUID.randomUUID() }
        whenever(athleteRepository.findByParentIdAndDeletedAtIsNull(parent.id!!)).thenReturn(listOf(athlete, sibling))
        whenever(enrollmentRepository.existsLiveInSeason(listOf(sibling.id!!), "2025/2026")).thenReturn(true)

        fun hasSiblingIn(season: String) = fees.resolveDiscountContext(athlete, season, emptyList()).hasSibling
        assertThat(hasSiblingIn("2025/2026")).isTrue()
        assertThat(hasSiblingIn("2026/2027")).isFalse()
    }

    @Test
    fun `without an activity there is no fee at all, not even a fixed one`() {
        assertThat(fees.standardFee(athlete, emptyList(), settings).isEmpty).isTrue()

        athlete.feeOverrideAmount = BigDecimal("45.00")
        val fee = fees.standardFee(athlete, emptyList(), settings)
        assertThat(fee.isEmpty).isTrue()
        assertThat(fee.total).isEqualByComparingTo("0")
    }

    @Test
    fun `an educator's child gets the educator-child discount the admin set`() {
        val educatorChild = noDiscount.copy(isEducatorChild = true)
        val withDiscount = AssociationSettings(educatorChildDiscount = BigDecimal("20"))

        assertThat(fees.appliedDiscounts(withDiscount, educatorChild))
            .containsExactly(DiscountResolver.EDUCATOR_CHILD_DISCOUNT_KEY to BigDecimal("20"))
        assertThat(fees.newActivityFee(enrollment("40.00").activity, withDiscount, educatorChild))
            .isEqualByComparingTo("32.00")
    }

    @Test
    fun `at 0 percent the educator-child discount is no discount and no bill line`() {
        assertThat(fees.appliedDiscounts(settings, noDiscount.copy(isEducatorChild = true))).isEmpty()
    }

    @Test
    fun `the athlete's own answer decides the educator-child discount`() {
        athlete.isEducatorChild = true
        val fee = fees.standardFee(athlete, listOf(enrollment("30.00")), AssociationSettings(educatorChildDiscount = BigDecimal("10")))

        assertThat(fee.total).isEqualByComparingTo("27.00")
    }

    @Test
    fun `a new activity costs its price less the discounts the athlete would get`() {
        val twoActivities = noDiscount.copy(activeEnrollmentCount = 2)

        assertThat(fees.newActivityFee(enrollment("40.00").activity, settings, twoActivities)).isEqualByComparingTo("36.00")
    }

    @Test
    fun `the fixed fee is owed once a month while one activity is billable`() {
        athlete.feeOverrideAmount = BigDecimal("45.00")
        val first = enrollment("30.00")
        suspended(first)

        assertThat(fees.fixedFeeFor(athlete, listOf(first, enrollment("40.00")), YearMonth.of(2026, 10)))
            .isEqualByComparingTo("45.00")
    }

    @Test
    fun `no fixed fee while every activity is suspended, off-season, for a free athlete or without one`() {
        val october = YearMonth.of(2026, 10)
        val onlyOne = enrollment("30.00")

        assertThat(fees.fixedFeeFor(athlete, listOf(onlyOne), october)).isNull()
        athlete.feeOverrideAmount = BigDecimal.ZERO
        assertThat(fees.fixedFeeFor(athlete, listOf(onlyOne), october)).isNull()
        athlete.feeOverrideAmount = BigDecimal("45.00")
        assertThat(fees.fixedFeeFor(athlete, listOf(onlyOne), YearMonth.of(2027, 7))).isNull()
        suspended(onlyOne)
        assertThat(fees.fixedFeeFor(athlete, listOf(onlyOne), october)).isNull()
    }

    @Test
    fun `an activity's charge keeps the fee before discount and the discount apart`() {
        val charge = fees.activityFeeFor(enrollment("30.00"), YearMonth.of(2026, 10), settings, noDiscount.copy(hasSibling = true))

        assertThat(charge!!.amount).isEqualByComparingTo("30.00")
        assertThat(charge.discount).isEqualByComparingTo("3.00")
    }

    @Test
    fun `the joining month is prorated, and a late joiner owes nothing that month`() {
        val september = YearMonth.of(2026, 9)

        assertThat(fees.activityFeeFor(enrollment("30.00", LocalDate.of(2026, 9, 15)), september, settings, noDiscount)!!.amount)
            .isEqualByComparingTo("15.00")
        assertThat(fees.activityFeeFor(enrollment("30.00", LocalDate.of(2026, 9, 25)), september, settings, noDiscount)).isNull()
    }

    @Test
    fun `no activity charge outside the season's September to June window`() {
        assertThat(fees.activityFeeFor(enrollment("30.00"), YearMonth.of(2027, 7), settings, noDiscount)).isNull()
        assertThat(fees.isInSeason(enrollment("30.00"), YearMonth.of(2027, 6))).isTrue()
    }

    @Test
    fun `a suspended activity is not billable`() {
        val enrollment = enrollment("30.00")
        suspended(enrollment)

        assertThat(fees.isBillable(enrollment, YearMonth.of(2026, 10))).isFalse()
    }
}
