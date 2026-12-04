package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.time.YearMonth
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.Mock
import org.mockito.Mockito.lenient
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.whenever
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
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
class FeeCalculationServiceTest {

    private lateinit var feeCalculationService: FeeCalculationService

    private lateinit var monthlyFeeService: MonthlyFeeService

    @Mock
    private lateinit var coachChildRule: CoachChildRule

    /** The guardians the coach-child rule says yes to (the rule itself is tested on its own). */

    private val coachChildParents = mutableListOf<Parent>()


    @org.junit.jupiter.api.BeforeEach
    fun coachChildFollowsTheTestList() {
        monthlyFeeService = MonthlyFeeService(athleteRepository, enrollmentRepository, coachChildRule, feeSuspensionService)
        feeCalculationService = FeeCalculationService(athleteRepository, enrollmentRepository, settingsService, monthlyFeeService)
        lenient().`when`(coachChildRule.applies(org.mockito.kotlin.any()))
            .thenAnswer { coachChildParents.any { p -> p === it.arguments[0] } }
    }

    @Mock
    private lateinit var athleteRepository: AthleteRepository

    @Mock
    private lateinit var enrollmentRepository: EnrollmentRepository

    @Mock
    private lateinit var settingsService: SettingsService

    @Mock
    private lateinit var feeSuspensionService: FeeSuspensionService

    private fun createSettings(
        siblingDiscount: BigDecimal = BigDecimal("10.00"),
        multiActivityDiscount: BigDecimal = BigDecimal("10.00"),
        coachChildDiscount: BigDecimal = BigDecimal("10.00"),
        siblingMultiActivityCumulative: Boolean = false,
        siblingCoachChildCumulative: Boolean = false,
        multiActivityCoachChildCumulative: Boolean = false,
    ): AssociationSettings {
        return AssociationSettings(
            siblingDiscount = siblingDiscount,
            multiActivityDiscount = multiActivityDiscount,
            coachChildDiscount = coachChildDiscount,
            siblingMultiActivityCumulative = siblingMultiActivityCumulative,
            siblingCoachChildCumulative = siblingCoachChildCumulative,
            multiActivityCoachChildCumulative = multiActivityCoachChildCumulative,
        )
    }

    private fun createParent(): Parent {
        val parent = Parent(
            name = "Maria Silva",
            email = "maria@example.com",
            phone = "912345678",
            relation = ParentRelation.MAE,
            whatsAppConsent = true,
        )
        parent.id = UUID.randomUUID()
        parent.createdAt = Instant.now()
        parent.updatedAt = Instant.now()
        return parent
    }

    private fun createAthlete(parent: Parent): Athlete {
        val athlete = Athlete(
            name = "Tomás Silva",
            birthDate = LocalDate.of(2015, 5, 10),
            gender = Gender.M,
            schoolYear = "ANO_4",
            isCaldinhasStudent = true,
            parent = parent,
        )
        athlete.id = UUID.randomUUID()
        athlete.createdAt = Instant.now()
        athlete.updatedAt = Instant.now()
        return athlete
    }

    private fun createActivity(price: BigDecimal): Activity {
        val activity = Activity(
            sport = "Futsal",
            level = "PETIZES",
            season = "2026/2027",
            price = price,
            location = "Pavilhão",
        )
        activity.id = UUID.randomUUID()
        return activity
    }

    private fun createEnrollment(
        athlete: Athlete,
        parent: Parent,
        activity: Activity,
        hasSibling: Boolean = false,
        isCoachChild: Boolean = false,
        status: EnrollmentStatus = EnrollmentStatus.ACTIVE,
    ): Enrollment {
        if (isCoachChild) coachChildParents.add(parent)
        // A sibling is derived from the athlete's links, not stored on the submission.
        if (hasSibling) athlete.siblings.add(createAthlete(parent))
        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = "2026/2027",
            consentCancel = true,
            consentData = true,
        )
        submission.id = UUID.randomUUID()
        submission.createdAt = Instant.now()
        submission.updatedAt = Instant.now()

        val enrollment = Enrollment(
            submission = submission,
            athlete = athlete,
            activity = activity,
            status = status,
        )
        enrollment.id = UUID.randomUUID()
        enrollment.createdAt = Instant.now()
        enrollment.updatedAt = Instant.now()
        return enrollment
    }

    @Test
    fun `Should return payment overview with no discounts`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity(BigDecimal("30.00"))
        val enrollment = createEnrollment(athlete = athlete, parent = parent, activity = activity)
        val settings = createSettings()

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(settingsService.getSettings()).thenReturn(settings)

        val result = feeCalculationService.getAthletePayments(athlete.id!!)

        assertEquals("Tomás Silva", result.athleteName)
        assertEquals(1, result.enrollments.size)
        val enrollmentPayment = result.enrollments[0]
        assertEquals(BigDecimal("30.00"), enrollmentPayment.feeBreakdown.basePrice)
        assertEquals(BigDecimal("30.00"), enrollmentPayment.feeBreakdown.totalMonthlyFee)
        assertEquals(0, enrollmentPayment.feeBreakdown.discounts.size)
    }

    @Test
    fun `Should apply sibling discount`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity(BigDecimal("30.00"))
        val enrollment = createEnrollment(athlete = athlete, parent = parent, activity = activity, hasSibling = true)
        val settings = createSettings(siblingDiscount = BigDecimal("10.00"))

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(settingsService.getSettings()).thenReturn(settings)

        val result = feeCalculationService.getAthletePayments(athlete.id!!)

        val breakdown = result.enrollments[0].feeBreakdown
        assertEquals(BigDecimal("30.00"), breakdown.basePrice)
        assertEquals(1, breakdown.discounts.size)
        assertEquals("Desconto Irmão", breakdown.discounts[0].label)
        assertEquals(BigDecimal("10.00"), breakdown.discounts[0].percentage)
        assertEquals(BigDecimal("3.00"), breakdown.discounts[0].amount)
        assertEquals(BigDecimal("27.00"), breakdown.totalMonthlyFee)
    }

    @Test
    fun `Should apply multi-activity discount when more than one active enrollment`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity1 = createActivity(BigDecimal("30.00"))
        val activity2 = createActivity(BigDecimal("20.00"))
        val enrollment1 = createEnrollment(athlete = athlete, parent = parent, activity = activity1)
        val enrollment2 = createEnrollment(athlete = athlete, parent = parent, activity = activity2)
        val settings = createSettings(multiActivityDiscount = BigDecimal("10.00"))

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment1, enrollment2))
        whenever(settingsService.getSettings()).thenReturn(settings)

        val result = feeCalculationService.getAthletePayments(athlete.id!!)

        assertEquals(2, result.enrollments.size)
        val breakdown1 = result.enrollments[0].feeBreakdown
        assertEquals(1, breakdown1.discounts.size)
        assertEquals("Desconto Multiatividade", breakdown1.discounts[0].label)
        assertEquals(BigDecimal("3.00"), breakdown1.discounts[0].amount)
        assertEquals(BigDecimal("27.00"), breakdown1.totalMonthlyFee)

        val breakdown2 = result.enrollments[1].feeBreakdown
        assertEquals(BigDecimal("2.00"), breakdown2.discounts[0].amount)
        assertEquals(BigDecimal("18.00"), breakdown2.totalMonthlyFee)
    }

    @Test
    fun `Should apply coach child discount`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity(BigDecimal("30.00"))
        val enrollment = createEnrollment(athlete = athlete, parent = parent, activity = activity, isCoachChild = true)
        val settings = createSettings(coachChildDiscount = BigDecimal("15.00"))

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(settingsService.getSettings()).thenReturn(settings)

        val result = feeCalculationService.getAthletePayments(athlete.id!!)

        val breakdown = result.enrollments[0].feeBreakdown
        assertEquals(1, breakdown.discounts.size)
        assertEquals("Desconto Filho de Treinador", breakdown.discounts[0].label)
        assertEquals(BigDecimal("15.00"), breakdown.discounts[0].percentage)
        assertEquals(BigDecimal("4.50"), breakdown.discounts[0].amount)
        assertEquals(BigDecimal("25.50"), breakdown.totalMonthlyFee)
    }

    @Test
    fun `Should apply cumulative discounts when configured`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity1 = createActivity(BigDecimal("30.00"))
        val activity2 = createActivity(BigDecimal("20.00"))
        val enrollment1 = createEnrollment(
            athlete = athlete, parent = parent, activity = activity1, hasSibling = true,
        )
        val enrollment2 = createEnrollment(
            athlete = athlete, parent = parent, activity = activity2, hasSibling = true,
        )
        val settings = createSettings(
            siblingDiscount = BigDecimal("10.00"),
            multiActivityDiscount = BigDecimal("10.00"),
            siblingMultiActivityCumulative = true,
        )

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment1, enrollment2))
        whenever(settingsService.getSettings()).thenReturn(settings)

        val result = feeCalculationService.getAthletePayments(athlete.id!!)

        val breakdown = result.enrollments[0].feeBreakdown
        assertEquals(2, breakdown.discounts.size)
        assertEquals(BigDecimal("24.00"), breakdown.totalMonthlyFee)
    }

    @Test
    fun `Should apply only higher discount when not cumulative`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity1 = createActivity(BigDecimal("30.00"))
        val activity2 = createActivity(BigDecimal("20.00"))
        val enrollment1 = createEnrollment(
            athlete = athlete, parent = parent, activity = activity1, hasSibling = true,
        )
        val enrollment2 = createEnrollment(
            athlete = athlete, parent = parent, activity = activity2, hasSibling = true,
        )
        val settings = createSettings(
            siblingDiscount = BigDecimal("15.00"),
            multiActivityDiscount = BigDecimal("10.00"),
            siblingMultiActivityCumulative = false,
        )

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment1, enrollment2))
        whenever(settingsService.getSettings()).thenReturn(settings)

        val result = feeCalculationService.getAthletePayments(athlete.id!!)

        val breakdown = result.enrollments[0].feeBreakdown
        assertEquals(1, breakdown.discounts.size)
        assertEquals("Desconto Irmão", breakdown.discounts[0].label)
        assertEquals(BigDecimal("25.50"), breakdown.totalMonthlyFee)
    }

    @Test
    fun `A 100 percent discount waives the insurance and enrolment fee, a smaller one does not`() {
        val coachChild = DiscountContext(activeEnrollmentCount = 1, hasSibling = false, isCoachChild = true)

        assertTrue(monthlyFeeService.waivesInitialFees(createSettings(coachChildDiscount = BigDecimal("100.00")), coachChild))
        assertFalse(monthlyFeeService.waivesInitialFees(createSettings(coachChildDiscount = BigDecimal("50.00")), coachChild))
        // Two discounts that stack to 100% waive them as well.
        val both = DiscountContext(activeEnrollmentCount = 2, hasSibling = false, isCoachChild = true)
        val stacked = createSettings(
            multiActivityDiscount = BigDecimal("40.00"),
            coachChildDiscount = BigDecimal("60.00"),
            multiActivityCoachChildCumulative = true,
        )
        assertTrue(monthlyFeeService.waivesInitialFees(stacked, both))
        // Not cumulative: only the larger one counts.
        assertFalse(monthlyFeeService.waivesInitialFees(createSettings(multiActivityDiscount = BigDecimal("40.00"), coachChildDiscount = BigDecimal("60.00")), both))
    }

    @Test
    fun `Should throw NotFoundException for unknown athlete`() {
        val unknownId = UUID.randomUUID()
        whenever(athleteRepository.findById(unknownId)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            feeCalculationService.getAthletePayments(unknownId)
        }
    }

    @Test
    fun `Should filter out cancelled enrollments`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity(BigDecimal("30.00"))
        val activeEnrollment = createEnrollment(
            athlete = athlete, parent = parent, activity = activity, status = EnrollmentStatus.ACTIVE,
        )
        val cancelledEnrollment = createEnrollment(
            athlete = athlete, parent = parent, activity = activity, status = EnrollmentStatus.CANCELLED,
        )
        val settings = createSettings()

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!))
            .thenReturn(listOf(activeEnrollment, cancelledEnrollment))
        whenever(settingsService.getSettings()).thenReturn(settings)

        val result = feeCalculationService.getAthletePayments(athlete.id!!)

        assertEquals(1, result.enrollments.size)
    }

    @Test
    fun `Should return overridden fee when enrollment has fee override`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity(BigDecimal("30.00"))
        val enrollment = createEnrollment(athlete = athlete, parent = parent, activity = activity)
        enrollment.feeOverrideAmount = BigDecimal("15.00")
        enrollment.feeOverrideNote = "Desconto especial"
        val settings = createSettings()

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(settingsService.getSettings()).thenReturn(settings)

        val result = feeCalculationService.getAthletePayments(athlete.id!!)

        val breakdown = result.enrollments[0].feeBreakdown
        assertTrue(breakdown.isOverridden)
        assertEquals(BigDecimal("15.00"), breakdown.totalMonthlyFee)
        assertEquals("Desconto especial", breakdown.overrideNote)
    }

    @Test
    fun `Should use athlete fee override as total monthly fee`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        athlete.feeOverrideAmount = BigDecimal("20.00")
        athlete.feeOverrideNote = "Acordo familiar"
        val activity = createActivity(BigDecimal("30.00"))
        val enrollment = createEnrollment(athlete = athlete, parent = parent, activity = activity)
        val settings = createSettings()

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(settingsService.getSettings()).thenReturn(settings)

        val result = feeCalculationService.getAthletePayments(athlete.id!!)

        assertEquals(BigDecimal("20.00"), result.totalMonthlyFee)
        assertEquals(BigDecimal("20.00"), result.athleteFeeOverride?.amount)
        assertEquals("Acordo familiar", result.athleteFeeOverride?.note)
    }

    @Test
    fun `Should set athlete fee override`() {
        val parent = createParent()
        val athlete = createAthlete(parent)

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.save(athlete)).thenReturn(athlete)

        feeCalculationService.setAthleteFeeOverride(
            athleteId = athlete.id!!,
            amount = BigDecimal("25.00"),
            note = "Desconto especial",
        )

        assertEquals(BigDecimal("25.00"), athlete.feeOverrideAmount)
        assertEquals("Desconto especial", athlete.feeOverrideNote)
    }

    @Test
    fun `Should clear athlete fee override`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        athlete.feeOverrideAmount = BigDecimal("25.00")
        athlete.feeOverrideNote = "Old note"

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.save(athlete)).thenReturn(athlete)

        feeCalculationService.clearAthleteFeeOverride(athleteId = athlete.id!!)

        assertEquals(null, athlete.feeOverrideAmount)
        assertEquals(null, athlete.feeOverrideNote)
    }

    @Test
    fun `Should set enrollment fee override`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity(BigDecimal("30.00"))
        val enrollment = createEnrollment(athlete = athlete, parent = parent, activity = activity)

        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(enrollmentRepository.save(enrollment)).thenReturn(enrollment)

        val athleteId = feeCalculationService.setEnrollmentFeeOverride(
            enrollmentId = enrollment.id!!,
            amount = BigDecimal("10.00"),
            note = "Promocional",
        )

        assertEquals(athlete.id, athleteId)
        assertEquals(BigDecimal("10.00"), enrollment.feeOverrideAmount)
        assertEquals("Promocional", enrollment.feeOverrideNote)
    }

    @Test
    fun `Should clear enrollment fee override`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity(BigDecimal("30.00"))
        val enrollment = createEnrollment(athlete = athlete, parent = parent, activity = activity)
        enrollment.feeOverrideAmount = BigDecimal("10.00")
        enrollment.feeOverrideNote = "Old"

        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(enrollmentRepository.save(enrollment)).thenReturn(enrollment)

        val athleteId = feeCalculationService.clearEnrollmentFeeOverride(enrollmentId = enrollment.id!!)

        assertEquals(athlete.id, athleteId)
        assertEquals(null, enrollment.feeOverrideAmount)
        assertEquals(null, enrollment.feeOverrideNote)
    }

    @Test
    fun `Should set join-month fee percentage`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity(BigDecimal("30.00"))
        val enrollment = createEnrollment(athlete = athlete, parent = parent, activity = activity)

        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(enrollmentRepository.save(enrollment)).thenReturn(enrollment)

        val athleteId = feeCalculationService.setJoinMonthFeePercentage(
            enrollmentId = enrollment.id!!,
            percentage = 35,
        )

        assertEquals(athlete.id, athleteId)
        assertEquals(35, enrollment.joinMonthFeePercentage)
    }

    @Test
    fun `Should reject join-month fee percentage outside 0 to 100`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity(BigDecimal("30.00"))
        val enrollment = createEnrollment(athlete = athlete, parent = parent, activity = activity)

        assertThrows(BadRequestException::class.java) {
            feeCalculationService.setJoinMonthFeePercentage(enrollmentId = enrollment.id!!, percentage = 150)
        }
        assertThrows(BadRequestException::class.java) {
            feeCalculationService.setJoinMonthFeePercentage(enrollmentId = enrollment.id!!, percentage = -1)
        }
    }

    @Test
    fun `Should clear join-month fee percentage`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity(BigDecimal("30.00"))
        val enrollment = createEnrollment(athlete = athlete, parent = parent, activity = activity)
        enrollment.joinMonthFeePercentage = 50

        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(enrollmentRepository.save(enrollment)).thenReturn(enrollment)

        val athleteId = feeCalculationService.clearJoinMonthFeePercentage(enrollmentId = enrollment.id!!)

        assertEquals(athlete.id, athleteId)
        assertEquals(null, enrollment.joinMonthFeePercentage)
    }

    // --- Join-month proration in computeFeeBreakdown ---

    private fun breakdownFor(
        priceEuro: String,
        effectiveStart: LocalDate,
        billingMonth: YearMonth?,
        joinMonthPercentage: Int? = null,
        hasSibling: Boolean = false,
        siblingDiscount: BigDecimal = BigDecimal("10.00"),
    ): BigDecimal {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity(BigDecimal(priceEuro))
        val enrollment = createEnrollment(
            athlete = athlete, parent = parent, activity = activity, hasSibling = hasSibling,
        )
        enrollment.effectiveStartDate = effectiveStart
        enrollment.joinMonthFeePercentage = joinMonthPercentage

        return monthlyFeeService.computeFeeBreakdown(
            enrollment = enrollment,
            settings = createSettings(siblingDiscount = siblingDiscount),
            hasSibling = hasSibling,
            isCoachChild = false,
            activeEnrollmentCount = 1,
            billingMonth = billingMonth,
        ).totalMonthlyFee
    }

    @Test
    fun `No billing month yields the full un-prorated fee`() {
        val fee = breakdownFor("30.00", LocalDate.of(2026, 9, 15), billingMonth = null)
        assertEquals(0, BigDecimal("30.00").compareTo(fee))
    }

    @Test
    fun `Join month at FULL tier bills 100 percent`() {
        val fee = breakdownFor("30.00", LocalDate.of(2026, 9, 5), YearMonth.of(2026, 9))
        assertEquals(0, BigDecimal("30.00").compareTo(fee))
    }

    @Test
    fun `Join month at HALF tier bills 50 percent of post-discount fee`() {
        val fee = breakdownFor("30.00", LocalDate.of(2026, 9, 15), YearMonth.of(2026, 9))
        assertEquals(0, BigDecimal("15.00").compareTo(fee))
    }

    @Test
    fun `Late joiner is not billed in the effective start month`() {
        val fee = breakdownFor("30.00", LocalDate.of(2026, 9, 25), YearMonth.of(2026, 9))
        assertEquals(0, BigDecimal.ZERO.compareTo(fee))
    }

    @Test
    fun `Late joiner bills full fee the following month`() {
        val fee = breakdownFor("30.00", LocalDate.of(2026, 9, 25), YearMonth.of(2026, 10))
        assertEquals(0, BigDecimal("30.00").compareTo(fee))
    }

    @Test
    fun `Month after a HALF join bills full fee`() {
        val fee = breakdownFor("30.00", LocalDate.of(2026, 9, 15), YearMonth.of(2026, 10))
        assertEquals(0, BigDecimal("30.00").compareTo(fee))
    }

    @Test
    fun `Admin join-month override replaces the tier default`() {
        // Would be HALF (50%) by tier, but admin sets 25%.
        val fee = breakdownFor("40.00", LocalDate.of(2026, 9, 15), YearMonth.of(2026, 9), joinMonthPercentage = 25)
        assertEquals(0, BigDecimal("10.00").compareTo(fee))
    }

    @Test
    fun `Admin override does not affect months after the join month`() {
        val fee = breakdownFor("40.00", LocalDate.of(2026, 9, 15), YearMonth.of(2026, 10), joinMonthPercentage = 25)
        assertEquals(0, BigDecimal("40.00").compareTo(fee))
    }

    @Test
    fun `Half join month applies to the post-discount fee`() {
        // 40 base - 10% sibling discount = 36 post-discount; HALF join month -> 18.
        val fee = breakdownFor(
            "40.00", LocalDate.of(2026, 9, 15), YearMonth.of(2026, 9),
            hasSibling = true, siblingDiscount = BigDecimal("10.00"),
        )
        assertEquals(0, BigDecimal("18.00").compareTo(fee))
    }
}
