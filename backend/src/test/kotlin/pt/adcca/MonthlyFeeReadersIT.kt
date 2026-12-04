package pt.adcca

import java.math.BigDecimal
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

/**
 * Every place that shows or bills an athlete's monthly fee, read side by side on the same family:
 * the admin's payment panel, the athlete list, the parent list and detail, the change preview the
 * parent sees, and the month's invoice. Pins the amounts each one gives today, so moving the fee
 * rule into one module cannot change any of them unnoticed.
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
    @Autowired private lateinit var invoiceGenerationService: InvoiceGenerationService
    @Autowired private lateinit var feeSuspensionService: FeeSuspensionService
    @Autowired private lateinit var lineItemRepository: InvoiceLineItemRepository
    @Autowired private lateinit var transactions: TransactionTemplate
    @Autowired private lateinit var settingsRepository: AssociationSettingsRepository

    private val season = "2026/2027"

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
            athleteList = athleteService.getAthletes().single { it.id == athlete.id.toString() }
                .totalMonthlyFee?.let(::money),
            parentDetail = detail.totalMonthlyFee?.let(::money),
            parentDetailActivities = detail.enrollmentFees.sumOf { money(it.monthlyFee) },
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

    private fun parentListTotal(parent: Parent): BigDecimal? =
        parentService.getParents().single { it.id == parent.id.toString() }.totalMonthlyFee?.let(::money)

    private fun money(value: Double) = BigDecimal(value).setScale(2, java.math.RoundingMode.HALF_UP)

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

    private fun activity(level: String, price: String): Activity = activityRepository.save(
        Activity(
            sport = "Futsal",
            level = level,
            season = season,
            price = BigDecimal(price),
            location = "Pavilhão",
            startDate = LocalDate.of(2026, 9, 1),
            insuranceFee = BigDecimal("15.00"),
            annualEnrollmentFee = BigDecimal("10.00"),
        ),
    )

    private fun enroll(parent: Parent, athlete: Athlete, activity: Activity): Enrollment {
        val submission = submissionRepository.save(
            EnrollmentSubmission(
                athlete = athlete,
                parent = parent,
                season = season,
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
                status = EnrollmentStatus.ACTIVE,
            ),
        )
    }
}
