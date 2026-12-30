package pt.adcca

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.transaction.support.TransactionTemplate
import pt.adcca.model.Activity
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AssociationSettingsRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.InvoiceLineItemRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.service.AthleteService
import pt.adcca.service.ChangePreviewService
import pt.adcca.service.FeeCalculationService
import pt.adcca.service.FeeSuspensionService
import pt.adcca.service.InvoiceGenerationService
import pt.adcca.service.ParentService
import pt.adcca.service.parentportal.ParentPortalService

/**
 * Every place that shows or bills an athlete's monthly fee, read side by side on the same family:
 * the admin's payment panel, the athlete list, the parent list and detail, the change preview the
 * parent sees, the parent portal, and the month's invoice. Pins the amounts each one gives, so a
 * change to the fee rule cannot change any of them unnoticed.
 */
class MonthlyFeeReadersIT : IntegrationTestBase() {

    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var enrollmentRepository: EnrollmentRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var feeCalculationService: FeeCalculationService
    @Autowired private lateinit var athleteService: AthleteService
    @Autowired private lateinit var parentService: ParentService
    @Autowired private lateinit var changePreviewService: ChangePreviewService
    @Autowired private lateinit var portalService: ParentPortalService
    @Autowired private lateinit var invoiceGenerationService: InvoiceGenerationService
    @Autowired private lateinit var feeSuspensionService: FeeSuspensionService
    @Autowired private lateinit var lineItemRepository: InvoiceLineItemRepository
    @Autowired private lateinit var transactions: TransactionTemplate
    @Autowired private lateinit var settingsRepository: AssociationSettingsRepository

    private val season = "2026/2027"

    private companion object {
        const val LAST_SEASON = "2025/2026"
        const val NEXT_SEASON = "2027/2028"
    }

    /** The discount settings other tests left behind, put back after each test. */
    private var savedSettings: AssociationSettings? = null

    @BeforeEach
    fun activeSeasonAndDefaultDiscounts() {
        seasonRepository.saveAndFlush(Season(name = season, isActive = true))
        // 10% each for siblings, a second activity and a coach's child, not stacking.
        savedSettings = settingsRepository.findById(1L).orElse(null)
        settingsRepository.saveAndFlush(AssociationSettings())
    }

    @AfterEach
    fun restoreSettings() {
        savedSettings?.let { settingsRepository.saveAndFlush(it) } ?: settingsRepository.deleteAll()
    }

    /** What each reader says the athlete pays a month; null where the reader shows no amount. */
    private data class Readings(
        val paymentPanel: BigDecimal,
        val athleteList: BigDecimal?,
        val parentDetail: BigDecimal?,
        val parentDetailActivities: BigDecimal,
        val changePreview: BigDecimal,
        val octoberInvoice: BigDecimal,
    )

    private fun read(parent: Parent, athlete: Athlete): Readings {
        val detail = parentService.getParentById(parent.id!!).athletes.single { it.id == athlete.id.toString() }
        val october = invoiceGenerationService.generateForParent(parent.id!!, "2026-10")
        return Readings(
            paymentPanel = feeCalculationService.getAthletePayments(athlete.id!!).totalMonthlyFee,
            athleteList = athleteListFee(athlete, season),
            parentDetail = detail.totalMonthlyFee,
            parentDetailActivities = detail.enrollmentFees.sumOf { it.monthlyFee },
            changePreview = changePreviewService.preview(athlete.id!!, emptyList(), emptyList()).monthlyBefore,
            octoberInvoice = october?.let { monthlyFeesOn(it.id!!, athlete) } ?: BigDecimal.ZERO,
        )
    }

    /** The athlete's monthly-fee lines on the invoice: each activity's fee, or the athlete's fixed fee. */
    private fun monthlyFeesOn(invoiceId: java.util.UUID, athlete: Athlete): BigDecimal = transactions.execute {
        lineItemRepository.findByInvoiceId(invoiceId)
            .filter { it.type == LineItemType.MONTHLY_FEE }
            .filter { (it.enrollment?.athlete?.id ?: it.athleteId) == athlete.id }
            .sumOf { it.netAmount }
    }

    private fun athleteListFee(athlete: Athlete, listed: String): BigDecimal? =
        athleteService.getAthletes(listed, historical = listed != season)
            .single { it.id == athlete.id.toString() }.totalMonthlyFee

    private fun parentListTotal(parent: Parent, listed: String = season): BigDecimal? =
        parentService.getParents(listed, historical = listed != season)
            .single { it.id == parent.id.toString() }.totalMonthlyFee

    /** The total the parent sees for the child in the portal, and each activity's fee by season. */
    private fun portal(parent: Parent, athlete: Athlete): Pair<BigDecimal?, Map<String, BigDecimal>> =
        transactions.execute {
            val child = portalService.athlete(parent, athleteRepository.findById(athlete.id!!).get())
            child.monthlyTotal to child.enrollments.associate { it.season to it.monthlyFee }
        }

    private fun assertReadings(actual: Readings, expected: Readings) {
        assertThat(actual.paymentPanel).describedAs("payment panel").isEqualByComparingTo(expected.paymentPanel)
        assertComparable(actual.athleteList, expected.athleteList, "athlete list")
        assertComparable(actual.parentDetail, expected.parentDetail, "parent detail")
        assertThat(actual.parentDetailActivities).describedAs("parent detail activities")
            .isEqualByComparingTo(expected.parentDetailActivities)
        assertThat(actual.changePreview).describedAs("change preview").isEqualByComparingTo(expected.changePreview)
        assertThat(actual.octoberInvoice).describedAs("October invoice").isEqualByComparingTo(expected.octoberInvoice)
    }

    private fun assertComparable(actual: BigDecimal?, expected: BigDecimal?, reader: String) {
        if (expected == null) {
            assertThat(actual).describedAs(reader).isNull()
        } else {
            assertThat(actual).describedAs(reader).isNotNull()
            assertThat(actual).describedAs(reader).isEqualByComparingTo(expected)
        }
    }

    private fun readings(
        paymentPanel: String,
        athleteList: String?,
        parentDetail: String?,
        parentDetailActivities: String,
        changePreview: String,
        octoberInvoice: String,
    ) = Readings(
        BigDecimal(paymentPanel),
        athleteList?.let(::BigDecimal),
        parentDetail?.let(::BigDecimal),
        BigDecimal(parentDetailActivities),
        BigDecimal(changePreview),
        BigDecimal(octoberInvoice),
    )

    @Test
    fun `one activity, no discount`() {
        val (parent, athlete) = family()
        enroll(parent, athlete, activity("PETIZES", "30.00"))

        assertReadings(read(parent, athlete), readings("30", "30", "30", "30", "30", "30"))
        assertThat(parentListTotal(parent)).isEqualByComparingTo("30")
    }

    @Test
    fun `two activities get the multi-activity discount on each`() {
        val (parent, athlete) = family()
        enroll(parent, athlete, activity("PETIZES", "30.00"))
        enroll(parent, athlete, activity("BENJAMINS", "40.00"))

        assertReadings(read(parent, athlete), readings("63", "63", "63", "63", "63", "63"))
        assertThat(parentListTotal(parent)).isEqualByComparingTo("63")
    }

    @Test
    fun `two siblings each get the sibling discount`() {
        val (parent, first) = family()
        val second = athlete(parent, "Second Child")
        enroll(parent, first, activity("PETIZES", "30.00"))
        enroll(parent, second, activity("BENJAMINS", "40.00"))

        assertReadings(read(parent, first), readings("27", "27", "27", "27", "27", "27"))
        assertReadings(read(parent, second), readings("36", "36", "36", "36", "36", "36"))
        assertThat(parentListTotal(parent)).isEqualByComparingTo("63")
    }

    @Test
    fun `a fixed fee for the athlete replaces every activity's fee`() {
        val (parent, athlete) = family()
        enroll(parent, athlete, activity("PETIZES", "30.00"))
        enroll(parent, athlete, activity("BENJAMINS", "40.00"))
        athleteRepository.save(athlete.apply { feeOverrideAmount = BigDecimal("45.00") })

        // The parent detail still lists each activity at its discounted price under the fixed total.
        assertReadings(read(parent, athlete), readings("45", "45", "45", "63", "45", "45"))
        assertThat(parentListTotal(parent)).isEqualByComparingTo("45")
    }

    @Test
    fun `a fixed fee of zero is a free athlete`() {
        val (parent, athlete) = family()
        enroll(parent, athlete, activity("PETIZES", "30.00"))
        athleteRepository.save(athlete.apply { feeOverrideAmount = BigDecimal.ZERO })

        assertReadings(read(parent, athlete), readings("0", "0", null, "30", "0", "0"))
        assertThat(parentListTotal(parent)).isNull()
    }

    @Test
    fun `a fixed fee on one activity keeps the other activity's discounted price`() {
        val (parent, athlete) = family()
        val fixed = enroll(parent, athlete, activity("PETIZES", "30.00"))
        enroll(parent, athlete, activity("BENJAMINS", "40.00"))
        enrollmentRepository.save(fixed.apply { feeOverrideAmount = BigDecimal("20.00") })

        assertReadings(read(parent, athlete), readings("56", "56", "56", "56", "56", "56"))
    }

    @Test
    fun `a suspended activity still shows on the screens but is not billed`() {
        val (parent, athlete) = family()
        val suspended = enroll(parent, athlete, activity("PETIZES", "30.00"))
        enroll(parent, athlete, activity("BENJAMINS", "40.00"))
        feeSuspensionService.createForEnrollment(suspended.id!!, LocalDate.now().minusDays(1), null, "Lesão")

        assertReadings(read(parent, athlete), readings("63", "63", "63", "63", "63", "36"))
    }

    @Test
    fun `an athlete with no activity shows no fee`() {
        val (parent, athlete) = family()

        assertReadings(read(parent, athlete), readings("0", null, null, "0", "0", "0"))
        assertThat(parentListTotal(parent)).isNull()
    }

    // --- An athlete with activities in more than one season: nothing closes last season's ---

    @Test
    fun `last season's activity is in no total and earns no discount`() {
        val (parent, athlete) = family()
        enroll(parent, athlete, activity("PETIZES", "20.00", LAST_SEASON))
        enroll(parent, athlete, activity("BENJAMINS", "30.00"))

        assertReadings(read(parent, athlete), readings("30", "30", "30", "30", "30", "30"))
        assertThat(parentListTotal(parent)).isEqualByComparingTo("30")
        // The parent still sees what last season cost, at that season's price.
        val (total, fees) = portal(parent, athlete)
        assertThat(total).isEqualByComparingTo("30")
        assertThat(fees).isEqualTo(mapOf(season to BigDecimal("30.00"), LAST_SEASON to BigDecimal("20.00")))
    }

    @Test
    fun `the lists show a past season's fee when that season is picked`() {
        val (parent, athlete) = family()
        enroll(parent, athlete, activity("PETIZES", "20.00", LAST_SEASON))
        enroll(parent, athlete, activity("BENJAMINS", "30.00"))

        assertThat(athleteListFee(athlete, LAST_SEASON)).isEqualByComparingTo("20")
        assertThat(parentListTotal(parent, LAST_SEASON)).isEqualByComparingTo("20")
    }

    @Test
    fun `an athlete who has not renewed shows no fee, not even a fixed one`() {
        val (parent, athlete) = family()
        enroll(parent, athlete, activity("PETIZES", "20.00", LAST_SEASON))
        val none = readings("0", null, null, "0", "0", "0")

        assertReadings(read(parent, athlete), none)
        assertThat(parentListTotal(parent)).isNull()
        assertThat(portal(parent, athlete).first).isNull()

        athleteRepository.save(athlete.apply { feeOverrideAmount = BigDecimal("45.00") })
        assertReadings(read(parent, athlete), none)
        assertThat(parentListTotal(parent)).isNull()
    }

    @Test
    fun `next season's activity is listed for the admin with its own fee, outside the total`() {
        val (parent, athlete) = family()
        seasonRepository.saveAndFlush(Season(name = NEXT_SEASON))
        enroll(parent, athlete, activity("PETIZES", "20.00", LAST_SEASON))
        enroll(parent, athlete, activity("BENJAMINS", "30.00"))
        enroll(parent, athlete, activity("INFANTIS", "35.00", NEXT_SEASON))

        assertReadings(read(parent, athlete), readings("30", "30", "30", "30", "30", "30"))
        val panel = feeCalculationService.getAthletePayments(athlete.id!!)
        assertThat(panel.season).isEqualTo(season)
        assertThat(panel.enrollments.map { it.season to it.feeBreakdown.totalMonthlyFee })
            .containsExactly(season to BigDecimal("30.00"), NEXT_SEASON to BigDecimal("35.00"))
    }

    // --- A brother or sister counts only with an activity in the season billed ---

    @Test
    fun `a sibling who has not renewed earns no discount`() {
        val (parent, athlete) = family()
        val sibling = athlete(parent, "Second Child")
        enroll(parent, sibling, activity("PETIZES", "20.00", LAST_SEASON))
        enroll(parent, athlete, activity("BENJAMINS", "30.00"))

        assertReadings(read(parent, athlete), readings("30", "30", "30", "30", "30", "30"))
        assertThat(parentListTotal(parent)).isEqualByComparingTo("30")
    }

    @Test
    fun `a sibling whose only activity was cancelled earns no discount`() {
        val (parent, athlete) = family()
        val sibling = athlete(parent, "Second Child")
        enroll(parent, sibling, activity("PETIZES", "20.00"), EnrollmentStatus.CANCELLED)
        enroll(parent, athlete, activity("BENJAMINS", "30.00"))

        assertReadings(read(parent, athlete), readings("30", "30", "30", "30", "30", "30"))
    }

    @Test
    fun `a sibling waiting for a place earns the discount`() {
        val (parent, athlete) = family()
        val sibling = athlete(parent, "Second Child")
        enroll(parent, sibling, activity("PETIZES", "20.00"), EnrollmentStatus.WAITLISTED)
        enroll(parent, athlete, activity("BENJAMINS", "30.00"))

        assertReadings(read(parent, athlete), readings("27", "27", "27", "27", "27", "27"))
    }

    @Test
    fun `a sibling linked by an admin, with another parent, follows the same rule`() {
        val (parent, athlete) = family()
        val (otherParent, sibling) = family()
        athleteService.linkSibling(athlete.id!!, sibling.id!!)
        enroll(parent, athlete, activity("BENJAMINS", "30.00"))
        assertReadings(read(parent, athlete), readings("30", "30", "30", "30", "30", "30"))

        enroll(otherParent, sibling, activity("PETIZES", "20.00"))
        assertThat(athleteListFee(athlete, season)).isEqualByComparingTo("27")
        assertThat(feeCalculationService.getAthletePayments(athlete.id!!).totalMonthlyFee).isEqualByComparingTo("27")
    }

    @Test
    fun `an archived sibling earns no discount, except in the list of the season they were in`() {
        val (parent, athlete) = family()
        val sibling = athlete(parent, "Second Child")
        enroll(parent, sibling, activity("PETIZES", "20.00", LAST_SEASON))
        enroll(parent, sibling, activity("INFANTIS", "20.00"))
        enroll(parent, athlete, activity("PETIZES", "20.00", LAST_SEASON))
        enroll(parent, athlete, activity("BENJAMINS", "30.00"))
        athleteRepository.save(sibling.apply { deletedAt = Instant.now() })

        assertReadings(read(parent, athlete), readings("30", "30", "30", "30", "30", "30"))
        val withArchived = athleteService.getAthletes(season, includeArchived = true)
        assertThat(withArchived.single { it.id == athlete.id.toString() }.totalMonthlyFee).isEqualByComparingTo("30")
        assertThat(athleteListFee(athlete, LAST_SEASON)).isEqualByComparingTo("18")
    }

    private fun family(): Pair<Parent, Athlete> {
        val parent = parentRepository.save(
            Parent(
                name = "Readers Parent",
                email = "readers-${System.nanoTime()}@test.com",
                phone = "912000000",
                relation = ParentRelation.PAI,
            ),
        )
        return parent to athlete(parent, "First Child")
    }

    private fun athlete(parent: Parent, name: String): Athlete = athleteRepository.save(
        Athlete(name = name, birthDate = LocalDate.of(2016, 3, 15), gender = Gender.M, parent = parent),
    )

    private fun activity(level: String, price: String, inSeason: String = season): Activity = activityRepository.save(
        Activity(
            sport = "Futsal",
            level = level,
            season = inSeason,
            price = BigDecimal(price),
            location = "Pavilhão",
            startDate = LocalDate.of(2026, 9, 1),
            insuranceFee = BigDecimal("15.00"),
            annualEnrollmentFee = BigDecimal("10.00"),
        ),
    )

    private fun enroll(
        parent: Parent,
        athlete: Athlete,
        activity: Activity,
        status: EnrollmentStatus = EnrollmentStatus.ACTIVE,
    ): Enrollment {
        val submission = submissionRepository.save(
            EnrollmentSubmission(
                athlete = athlete,
                parent = parent,
                season = activity.season,
                consentCancel = true,
                consentData = true,
            ),
        )
        return enrollmentRepository.save(
            Enrollment(
                submission = submission,
                athlete = athlete,
                activity = activity,
                effectiveStartDate = LocalDate.of(2026, 9, 1),
                status = status,
            ),
        )
    }
}
