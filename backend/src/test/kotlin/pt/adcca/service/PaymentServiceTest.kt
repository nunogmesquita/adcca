package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Level
import pt.adcca.model.Parent
import pt.adcca.model.Payment
import pt.adcca.model.PaymentStatus
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.Location
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AssociationSettingsRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.PaymentRepository
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.time.YearMonth
import java.util.Optional
import java.util.UUID
import pt.adcca.repository.ActivityRepository
import pt.adcca.service.SeasonService

class PaymentServiceTest {

    private val athleteRepository: AthleteRepository = mock()
    private val enrollmentRepository: EnrollmentRepository = mock()
    private val paymentRepository: PaymentRepository = mock()
    private val settingsRepository: AssociationSettingsRepository = mock()
    private val activityRepository: ActivityRepository = mock()
    private val seasonService: SeasonService = mock()

    private val service = PaymentService(
        athleteRepository = athleteRepository,
        enrollmentRepository = enrollmentRepository,
        paymentRepository = paymentRepository,
        settingsRepository = settingsRepository,
        activityRepository = activityRepository,
        seasonService = seasonService,
    )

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
        val level = Level(sport = "FUTSAL", name = "Petizes", groupKey = "PETIZES", displayOrder = 1)
        level.id = UUID.randomUUID()
        val activity = Activity(
            sport = "FUTSAL",
            level = level,
            season = "2026/2027",
            price = price,
            location = Location.PAVILHAO,
        )
        activity.id = UUID.randomUUID()
        return activity
    }

    private fun createEnrollment(
        athlete: Athlete,
        parent: Parent,
        activity: Activity?,
        hasSibling: Boolean = false,
        isCoachChild: Boolean = false,
        status: EnrollmentStatus = EnrollmentStatus.ACTIVE,
    ): Enrollment {
        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = "2026/2027",
            hasSibling = hasSibling,
            isCoachChild = isCoachChild,
            consentCancel = true,
            consentData = true,
        )
        submission.id = UUID.randomUUID()
        submission.createdAt = Instant.now()
        submission.updatedAt = Instant.now()

        val enrollment = Enrollment(
            submission = submission,
            athlete = athlete,
            sport = "FUTSAL",
            levelGroup = "PETIZES",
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
        // Given
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity(BigDecimal("30.00"))
        val enrollment = createEnrollment(
            athlete = athlete,
            parent = parent,
            activity = activity,
        )
        val settings = createSettings()

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.of(settings))
        whenever(paymentRepository.findByEnrollmentId(enrollment.id!!)).thenReturn(emptyList())

        // When
        val result = service.getAthletePayments(athlete.id!!)

        // Then
        assertEquals("Tomás Silva", result.athleteName)
        assertEquals(1, result.enrollments.size)
        val enrollmentPayment = result.enrollments[0]
        assertEquals(BigDecimal("30.00"), enrollmentPayment.feeBreakdown.basePrice)
        assertEquals(BigDecimal("30.00"), enrollmentPayment.feeBreakdown.totalMonthlyFee)
        assertEquals(0, enrollmentPayment.feeBreakdown.discounts.size)
        assertEquals(0, enrollmentPayment.payments.size)
    }

    @Test
    fun `Should apply sibling discount`() {
        // Given
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity(BigDecimal("30.00"))
        val enrollment = createEnrollment(
            athlete = athlete,
            parent = parent,
            activity = activity,
            hasSibling = true,
        )
        val settings = createSettings(siblingDiscount = BigDecimal("10.00"))

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.of(settings))
        whenever(paymentRepository.findByEnrollmentId(enrollment.id!!)).thenReturn(emptyList())

        // When
        val result = service.getAthletePayments(athlete.id!!)

        // Then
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
        // Given
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity1 = createActivity(BigDecimal("30.00"))
        val activity2 = createActivity(BigDecimal("20.00"))
        val enrollment1 = createEnrollment(
            athlete = athlete,
            parent = parent,
            activity = activity1,
        )
        val enrollment2 = createEnrollment(
            athlete = athlete,
            parent = parent,
            activity = activity2,
        )
        val settings = createSettings(multiActivityDiscount = BigDecimal("10.00"))

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment1, enrollment2))
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.of(settings))
        whenever(paymentRepository.findByEnrollmentId(enrollment1.id!!)).thenReturn(emptyList())
        whenever(paymentRepository.findByEnrollmentId(enrollment2.id!!)).thenReturn(emptyList())

        // When
        val result = service.getAthletePayments(athlete.id!!)

        // Then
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
        // Given
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity(BigDecimal("30.00"))
        val enrollment = createEnrollment(
            athlete = athlete,
            parent = parent,
            activity = activity,
            isCoachChild = true,
        )
        val settings = createSettings(coachChildDiscount = BigDecimal("15.00"))

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.of(settings))
        whenever(paymentRepository.findByEnrollmentId(enrollment.id!!)).thenReturn(emptyList())

        // When
        val result = service.getAthletePayments(athlete.id!!)

        // Then
        val breakdown = result.enrollments[0].feeBreakdown
        assertEquals(1, breakdown.discounts.size)
        assertEquals("Desconto Filho de Treinador", breakdown.discounts[0].label)
        assertEquals(BigDecimal("15.00"), breakdown.discounts[0].percentage)
        assertEquals(BigDecimal("4.50"), breakdown.discounts[0].amount)
        assertEquals(BigDecimal("25.50"), breakdown.totalMonthlyFee)
    }

    @Test
    fun `Should apply cumulative discounts when configured`() {
        // Given
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity1 = createActivity(BigDecimal("30.00"))
        val activity2 = createActivity(BigDecimal("20.00"))
        val enrollment1 = createEnrollment(
            athlete = athlete,
            parent = parent,
            activity = activity1,
            hasSibling = true,
        )
        val enrollment2 = createEnrollment(
            athlete = athlete,
            parent = parent,
            activity = activity2,
            hasSibling = true,
        )
        val settings = createSettings(
            siblingDiscount = BigDecimal("10.00"),
            multiActivityDiscount = BigDecimal("10.00"),
            siblingMultiActivityCumulative = true,
        )

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment1, enrollment2))
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.of(settings))
        whenever(paymentRepository.findByEnrollmentId(enrollment1.id!!)).thenReturn(emptyList())
        whenever(paymentRepository.findByEnrollmentId(enrollment2.id!!)).thenReturn(emptyList())

        // When
        val result = service.getAthletePayments(athlete.id!!)

        // Then
        val breakdown = result.enrollments[0].feeBreakdown
        assertEquals(2, breakdown.discounts.size)
        // Both discounts applied: 30 - 3 (sibling) - 3 (multi) = 24
        assertEquals(BigDecimal("24.00"), breakdown.totalMonthlyFee)
    }

    @Test
    fun `Should apply only higher discount when not cumulative`() {
        // Given
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity1 = createActivity(BigDecimal("30.00"))
        val activity2 = createActivity(BigDecimal("20.00"))
        val enrollment1 = createEnrollment(
            athlete = athlete,
            parent = parent,
            activity = activity1,
            hasSibling = true,
        )
        val enrollment2 = createEnrollment(
            athlete = athlete,
            parent = parent,
            activity = activity2,
            hasSibling = true,
        )
        val settings = createSettings(
            siblingDiscount = BigDecimal("15.00"),
            multiActivityDiscount = BigDecimal("10.00"),
            siblingMultiActivityCumulative = false,
        )

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment1, enrollment2))
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.of(settings))
        whenever(paymentRepository.findByEnrollmentId(enrollment1.id!!)).thenReturn(emptyList())
        whenever(paymentRepository.findByEnrollmentId(enrollment2.id!!)).thenReturn(emptyList())

        // When
        val result = service.getAthletePayments(athlete.id!!)

        // Then
        val breakdown = result.enrollments[0].feeBreakdown
        // Only sibling discount (15%) applied: 30 - 4.50 = 25.50
        assertEquals(1, breakdown.discounts.size)
        assertEquals("Desconto Irmão", breakdown.discounts[0].label)
        assertEquals(BigDecimal("25.50"), breakdown.totalMonthlyFee)
    }

    @Test
    fun `Should return existing payments`() {
        // Given
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity(BigDecimal("30.00"))
        val enrollment = createEnrollment(
            athlete = athlete,
            parent = parent,
            activity = activity,
        )
        val settings = createSettings()

        val payment = Payment(
            enrollment = enrollment,
            referenceMonth = YearMonth.of(2026, 10),
            amount = BigDecimal("30.00"),
            status = PaymentStatus.PAID,
            paidAt = Instant.parse("2026-10-08T10:00:00Z"),
        )
        payment.id = UUID.randomUUID()
        payment.createdAt = Instant.now()
        payment.updatedAt = Instant.now()

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.of(settings))
        whenever(paymentRepository.findByEnrollmentId(enrollment.id!!)).thenReturn(listOf(payment))

        // When
        val result = service.getAthletePayments(athlete.id!!)

        // Then
        val payments = result.enrollments[0].payments
        assertEquals(1, payments.size)
        assertEquals("2026-10", payments[0].referenceMonth)
        assertEquals(BigDecimal("30.00"), payments[0].amount)
        assertEquals("PAID", payments[0].status)
        assertTrue(payments[0].paidAt != null)
    }

    @Test
    fun `Should throw NotFoundException for unknown athlete`() {
        // Given
        val unknownId = UUID.randomUUID()
        whenever(athleteRepository.findById(unknownId)).thenReturn(Optional.empty())

        // When / Then
        assertThrows(NotFoundException::class.java) {
            service.getAthletePayments(unknownId)
        }
    }

    @Test
    fun `Should filter out cancelled enrollments`() {
        // Given
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity(BigDecimal("30.00"))
        val activeEnrollment = createEnrollment(
            athlete = athlete,
            parent = parent,
            activity = activity,
            status = EnrollmentStatus.ACTIVE,
        )
        val cancelledEnrollment = createEnrollment(
            athlete = athlete,
            parent = parent,
            activity = activity,
            status = EnrollmentStatus.CANCELLED,
        )
        val settings = createSettings()

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!))
            .thenReturn(listOf(activeEnrollment, cancelledEnrollment))
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.of(settings))
        whenever(paymentRepository.findByEnrollmentId(activeEnrollment.id!!)).thenReturn(emptyList())

        // When
        val result = service.getAthletePayments(athlete.id!!)

        // Then
        assertEquals(1, result.enrollments.size)
    }

    @Test
    fun `Should handle enrollment without assigned activity`() {
        // Given
        val parent = createParent()
        val athlete = createAthlete(parent)
        val enrollment = createEnrollment(
            athlete = athlete,
            parent = parent,
            activity = null,
        )
        val settings = createSettings()

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.of(settings))
        whenever(paymentRepository.findByEnrollmentId(enrollment.id!!)).thenReturn(emptyList())
        whenever(seasonService.getActiveSeason()).thenReturn(
            pt.adcca.model.Season(name = "2026/2027", isActive = true),
        )
        whenever(activityRepository.findBySeasonAndSportAndLevelGroupKey(
            season = "2026/2027",
            sport = "FUTSAL",
            levelGroupKey = "PETIZES",
        )).thenReturn(emptyList())

        // When
        val result = service.getAthletePayments(athlete.id!!)

        // Then
        val breakdown = result.enrollments[0].feeBreakdown
        assertEquals(BigDecimal.ZERO, breakdown.basePrice)
        assertEquals(BigDecimal.ZERO, breakdown.totalMonthlyFee)
        assertEquals(null, result.enrollments[0].activityId)
    }

    @Test
    fun `Should resolve activity for unassigned enrollment`() {
        // Given
        val parent = createParent()
        val athlete = createAthlete(parent)
        val enrollment = createEnrollment(
            athlete = athlete,
            parent = parent,
            activity = null,
        )
        val matchingActivity = createActivity(BigDecimal("25.00"))
        val settings = createSettings()

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.of(settings))
        whenever(paymentRepository.findByEnrollmentId(enrollment.id!!)).thenReturn(emptyList())
        whenever(seasonService.getActiveSeason()).thenReturn(
            pt.adcca.model.Season(name = "2026/2027", isActive = true),
        )
        whenever(activityRepository.findBySeasonAndSportAndLevelGroupKey(
            season = "2026/2027",
            sport = "FUTSAL",
            levelGroupKey = "PETIZES",
        )).thenReturn(listOf(matchingActivity))

        // When
        val result = service.getAthletePayments(athlete.id!!)

        // Then
        val breakdown = result.enrollments[0].feeBreakdown
        assertEquals(BigDecimal("25.00"), breakdown.basePrice)
        assertEquals(BigDecimal("25.00"), breakdown.totalMonthlyFee)
    }

    @Test
    fun `Should return overridden fee when enrollment has fee override`() {
        // Given
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity(BigDecimal("30.00"))
        val enrollment = createEnrollment(
            athlete = athlete,
            parent = parent,
            activity = activity,
        )
        enrollment.feeOverrideAmount = BigDecimal("15.00")
        enrollment.feeOverrideNote = "Desconto especial"
        val settings = createSettings()

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.of(settings))
        whenever(paymentRepository.findByEnrollmentId(enrollment.id!!)).thenReturn(emptyList())

        // When
        val result = service.getAthletePayments(athlete.id!!)

        // Then
        val breakdown = result.enrollments[0].feeBreakdown
        assertTrue(breakdown.isOverridden)
        assertEquals(BigDecimal("15.00"), breakdown.totalMonthlyFee)
        assertEquals("Desconto especial", breakdown.overrideNote)
    }

    @Test
    fun `Should use athlete fee override as total monthly fee`() {
        // Given
        val parent = createParent()
        val athlete = createAthlete(parent)
        athlete.feeOverrideAmount = BigDecimal("20.00")
        athlete.feeOverrideNote = "Acordo familiar"
        val activity = createActivity(BigDecimal("30.00"))
        val enrollment = createEnrollment(
            athlete = athlete,
            parent = parent,
            activity = activity,
        )
        val settings = createSettings()

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.of(settings))
        whenever(paymentRepository.findByEnrollmentId(enrollment.id!!)).thenReturn(emptyList())

        // When
        val result = service.getAthletePayments(athlete.id!!)

        // Then
        assertEquals(BigDecimal("20.00"), result.totalMonthlyFee)
        assertEquals(BigDecimal("20.00"), result.athleteFeeOverride?.amount)
        assertEquals("Acordo familiar", result.athleteFeeOverride?.note)
    }

    @Test
    fun `Should set athlete fee override`() {
        // Given
        val parent = createParent()
        val athlete = createAthlete(parent)

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.save(athlete)).thenReturn(athlete)

        // When
        service.setAthleteFeeOverride(
            athleteId = athlete.id!!,
            amount = BigDecimal("25.00"),
            note = "Desconto especial",
        )

        // Then
        assertEquals(BigDecimal("25.00"), athlete.feeOverrideAmount)
        assertEquals("Desconto especial", athlete.feeOverrideNote)
    }

    @Test
    fun `Should clear athlete fee override`() {
        // Given
        val parent = createParent()
        val athlete = createAthlete(parent)
        athlete.feeOverrideAmount = BigDecimal("25.00")
        athlete.feeOverrideNote = "Old note"

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.save(athlete)).thenReturn(athlete)

        // When
        service.clearAthleteFeeOverride(athleteId = athlete.id!!)

        // Then
        assertEquals(null, athlete.feeOverrideAmount)
        assertEquals(null, athlete.feeOverrideNote)
    }

    @Test
    fun `Should set enrollment fee override`() {
        // Given
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity(BigDecimal("30.00"))
        val enrollment = createEnrollment(
            athlete = athlete,
            parent = parent,
            activity = activity,
        )

        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(enrollmentRepository.save(enrollment)).thenReturn(enrollment)

        // When
        val athleteId = service.setEnrollmentFeeOverride(
            enrollmentId = enrollment.id!!,
            amount = BigDecimal("10.00"),
            note = "Promocional",
        )

        // Then
        assertEquals(athlete.id, athleteId)
        assertEquals(BigDecimal("10.00"), enrollment.feeOverrideAmount)
        assertEquals("Promocional", enrollment.feeOverrideNote)
    }

    @Test
    fun `Should clear enrollment fee override`() {
        // Given
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity(BigDecimal("30.00"))
        val enrollment = createEnrollment(
            athlete = athlete,
            parent = parent,
            activity = activity,
        )
        enrollment.feeOverrideAmount = BigDecimal("10.00")
        enrollment.feeOverrideNote = "Old"

        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(enrollmentRepository.save(enrollment)).thenReturn(enrollment)

        // When
        val athleteId = service.clearEnrollmentFeeOverride(enrollmentId = enrollment.id!!)

        // Then
        assertEquals(athlete.id, athleteId)
        assertEquals(null, enrollment.feeOverrideAmount)
        assertEquals(null, enrollment.feeOverrideNote)
    }
}
