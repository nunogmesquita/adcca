package pt.adcca

import java.math.BigDecimal
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Invoice
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.service.FeeSuspensionService
import pt.adcca.service.InvoiceGenerationService

/**
 * End-to-end billing flow against a real database (no mocks): season -> activity with a start date
 * -> enrollment -> invoice generation. Exercises the real BillingCalendar proration, September
 * initial-fee targeting, and the off-cycle catch-up path together.
 */
class BillingFlowIT : IntegrationTestBase() {

    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var enrollmentRepository: EnrollmentRepository
    @Autowired private lateinit var enrollmentSubmissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var invoiceRepository: InvoiceRepository
    @Autowired private lateinit var invoiceGenerationService: InvoiceGenerationService
    @Autowired private lateinit var feeSuspensionService: FeeSuspensionService

    private val season = "2026/2027"

    private fun activity(
        startDate: LocalDate?,
        level: String = "PETIZES",
        season: String = this.season,
        price: String = "30.00",
    ): Activity = activityRepository.save(
        Activity(
            sport = "Futsal",
            level = level,
            season = season,
            price = BigDecimal(price),
            location = "Pavilhão",
            startDate = startDate,
            insuranceFee = BigDecimal("15.00"),
            annualEnrollmentFee = BigDecimal("10.00"),
        ),
    )

    private fun parentWithAthlete(): Pair<Parent, Athlete> {
        val parent = parentRepository.save(
            Parent(
                name = "Flow Parent",
                email = "flow-${System.nanoTime()}@test.com",
                phone = "912000000",
                relation = ParentRelation.PAI,
            ),
        )
        val athlete = athleteRepository.save(
            Athlete(
                name = "Flow Athlete",
                birthDate = LocalDate.of(2016, 3, 15),
                gender = Gender.M,
                parent = parent,
            ),
        )
        return parent to athlete
    }

    private fun enroll(parent: Parent, athlete: Athlete, activity: Activity, effectiveStart: LocalDate): Enrollment {
        val submission = enrollmentSubmissionRepository.save(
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
                effectiveStartDate = effectiveStart,
                status = EnrollmentStatus.ACTIVE,
            ),
        )
    }

    @Test
    fun `September invoice for a mid-month joiner is half the monthly fee plus full initial fees`() {
        val (parent, athlete) = parentWithAthlete()
        val act = activity(startDate = LocalDate.of(2026, 9, 1))
        // Enrolls Sep 15 -> HALF tier for the join month.
        enroll(parent, athlete, act, effectiveStart = LocalDate.of(2026, 9, 15))

        val invoice = invoiceGenerationService.generateForParent(parent.id!!, "2026-09")

        assertNotNull(invoice)
        // 15 (half of 30) + 15 insurance + 10 enrollment = 40
        assertEquals(0, BigDecimal("40.00").compareTo(invoice!!.grossAmount))
        assertEquals(1, invoice.lineItems.count { it.type == LineItemType.MONTHLY_FEE })
        assertEquals(0, BigDecimal("15.00").compareTo(invoice.lineItems.first { it.type == LineItemType.MONTHLY_FEE }.amount))
        assertEquals(1, invoice.lineItems.count { it.type == LineItemType.INSURANCE })
        assertEquals(1, invoice.lineItems.count { it.type == LineItemType.ENROLLMENT_FEE })
    }

    @Test
    fun `October invoice bills the full monthly fee and no initial fees`() {
        val (parent, athlete) = parentWithAthlete()
        val act = activity(startDate = LocalDate.of(2026, 9, 1))
        enroll(parent, athlete, act, effectiveStart = LocalDate.of(2026, 9, 15))

        // First bill September (consumes the once-per-season initial fees)...
        invoiceGenerationService.generateForParent(parent.id!!, "2026-09")
        // ...then October should be a clean full month.
        val october = invoiceGenerationService.generateForParent(parent.id!!, "2026-10")

        assertNotNull(october)
        assertEquals(0, BigDecimal("30.00").compareTo(october!!.grossAmount))
        assertEquals(0, october.lineItems.count { it.type == LineItemType.INSURANCE })
        assertEquals(0, october.lineItems.count { it.type == LineItemType.ENROLLMENT_FEE })
    }

    @Test
    fun `late second-half joiner is not billed the monthly fee in the start month`() {
        val (parent, athlete) = parentWithAthlete()
        val act = activity(startDate = LocalDate.of(2026, 9, 1))
        // Enrolls Sep 25 -> NEXT_MONTH tier: no monthly fee for September, but initial fees still due.
        enroll(parent, athlete, act, effectiveStart = LocalDate.of(2026, 9, 25))

        val september = invoiceGenerationService.generateForParent(parent.id!!, "2026-09")

        assertNotNull(september)
        assertEquals(0, september!!.lineItems.count { it.type == LineItemType.MONTHLY_FEE })
        // 15 insurance + 10 enrollment
        assertEquals(0, BigDecimal("25.00").compareTo(september.grossAmount))
    }

    @Test
    fun `no invoice is generated for an off-season month like July`() {
        val (parent, athlete) = parentWithAthlete()
        val act = activity(startDate = LocalDate.of(2026, 9, 1))
        enroll(parent, athlete, act, effectiveStart = LocalDate.of(2026, 9, 1))

        // July 2027 is outside the 2026/2027 Sept-June window.
        val july = invoiceGenerationService.generateForParent(parent.id!!, "2027-07")

        assertEquals(null, july)
    }

    @Test
    fun `June is billed as the last month of the season`() {
        val (parent, athlete) = parentWithAthlete()
        val act = activity(startDate = LocalDate.of(2026, 9, 1))
        enroll(parent, athlete, act, effectiveStart = LocalDate.of(2026, 9, 1))
        // September carries the season's initial fees, so June is the monthly fee alone.
        invoiceGenerationService.generateForParent(parent.id!!, "2026-09")

        val june = invoiceGenerationService.generateForParent(parent.id!!, "2027-06")

        assertNotNull(june)
        assertEquals(0, BigDecimal("30.00").compareTo(june!!.grossAmount))
        assertEquals(1, june.lineItems.count { it.type == LineItemType.MONTHLY_FEE })
    }

    @Test
    fun `catch-up invoice bills a late joiner immediately on its own off-cycle document`() {
        val (parent, athlete) = parentWithAthlete()
        val act = activity(startDate = LocalDate.of(2026, 10, 1))
        // Joins Oct 5 (FULL tier), after October's run already happened.
        val enrollment = enroll(parent, athlete, act, effectiveStart = LocalDate.of(2026, 10, 5))

        val catchUp = invoiceGenerationService.generateCatchUpForEnrollments(listOf(enrollment.id!!), "2026-10").singleOrNull()

        assertNotNull(catchUp)
        assertTrue(catchUp!!.offCycle)
        // 30 monthly (full) + 15 insurance + 10 enrollment = 55
        assertEquals(0, BigDecimal("55.00").compareTo(catchUp.grossAmount))
        assertEquals(1, catchUp.lineItems.count { it.type == LineItemType.MONTHLY_FEE })
        assertEquals(1, catchUp.lineItems.count { it.type == LineItemType.INSURANCE })
        assertEquals(1, catchUp.lineItems.count { it.type == LineItemType.ENROLLMENT_FEE })
    }

    @Test
    fun `a late joiner whose parent already has the month's invoice still gets a catch-up invoice`() {
        val (parent, firstChild) = parentWithAthlete()
        val act = activity(startDate = LocalDate.of(2026, 10, 1))
        enroll(parent, firstChild, act, effectiveStart = LocalDate.of(2026, 10, 1))
        val regular = invoiceGenerationService.generateForParent(parent.id!!, "2026-10")
        assertNotNull(regular)

        val sibling = athleteRepository.save(
            Athlete(name = "Late Sibling", birthDate = LocalDate.of(2017, 4, 1), gender = Gender.F, parent = parent),
        )
        val lateEnrollment = enroll(parent, sibling, act, effectiveStart = LocalDate.of(2026, 10, 5))

        val catchUp = invoiceGenerationService.generateCatchUpForEnrollments(listOf(lateEnrollment.id!!), "2026-10").singleOrNull()
        invoiceRepository.flush()

        assertNotNull(catchUp)
        assertTrue(catchUp!!.offCycle)
        // The regular monthly run still finds the regular invoice, not the off-cycle one.
        assertEquals(regular!!.id, invoiceGenerationService.generateForParent(parent.id!!, "2026-10")!!.id)
    }

    @Test
    fun `initial fees on a cancelled invoice are billed again`() {
        val (parent, athlete) = parentWithAthlete()
        val act = activity(startDate = LocalDate.of(2026, 9, 1))
        val enrollment = enroll(parent, athlete, act, effectiveStart = LocalDate.of(2026, 9, 1))
        val september = invoiceGenerationService.generateForParent(parent.id!!, "2026-09")!!
        september.status = pt.adcca.model.InvoiceStatus.CANCELLED
        invoiceRepository.saveAndFlush(september)

        val catchUp = invoiceGenerationService.generateCatchUpForEnrollments(listOf(enrollment.id!!), "2026-10").single()

        assertEquals(1, catchUp.lineItems.count { it.type == LineItemType.INSURANCE })
        assertEquals(1, catchUp.lineItems.count { it.type == LineItemType.ENROLLMENT_FEE })
    }

    @Test
    fun `initial fees still count once the enrollment they were billed through is gone`() {
        val (parent, athlete) = parentWithAthlete()
        val act = activity(startDate = LocalDate.of(2026, 9, 1))
        val first = enroll(parent, athlete, act, effectiveStart = LocalDate.of(2026, 9, 1))
        val september = invoiceGenerationService.generateForParent(parent.id!!, "2026-09")!!
        september.lineItems.forEach { it.enrollment = null }
        invoiceRepository.saveAndFlush(september)
        enrollmentRepository.delete(first)
        val second = enroll(parent, athlete, activity(startDate = LocalDate.of(2026, 9, 1)), effectiveStart = LocalDate.of(2026, 10, 1))

        val catchUp = invoiceGenerationService.generateCatchUpForEnrollments(listOf(second.id!!), "2026-10").single()

        assertEquals(0, catchUp.lineItems.count { it.type == LineItemType.INSURANCE })
    }

    @Test
    fun `a mid-season joiner pays the initial fees on their first regular invoice`() {
        val (parent, athlete) = parentWithAthlete()
        enroll(parent, athlete, activity(startDate = LocalDate.of(2026, 9, 1)), effectiveStart = LocalDate.of(2026, 11, 3))

        val november = invoiceGenerationService.generateForParent(parent.id!!, "2026-11")!!
        val december = invoiceGenerationService.generateForParent(parent.id!!, "2026-12")!!

        assertEquals(1, november.lineItems.count { it.type == LineItemType.INSURANCE })
        assertEquals(1, november.lineItems.count { it.type == LineItemType.ENROLLMENT_FEE })
        assertEquals(0, december.lineItems.count { it.type == LineItemType.INSURANCE || it.type == LineItemType.ENROLLMENT_FEE })
    }

    @Test
    fun `a cancelled regular invoice can be issued again for the same month`() {
        val (parent, athlete) = parentWithAthlete()
        enroll(parent, athlete, activity(startDate = LocalDate.of(2026, 9, 1)), effectiveStart = LocalDate.of(2026, 9, 1))
        val wrong = invoiceGenerationService.generateForParent(parent.id!!, "2026-10")!!
        wrong.status = pt.adcca.model.InvoiceStatus.CANCELLED
        invoiceRepository.saveAndFlush(wrong)

        val reissued = invoiceGenerationService.generateForParent(parent.id!!, "2026-10")!!

        assertTrue(reissued.id != wrong.id)
        assertEquals(pt.adcca.model.InvoiceStatus.DRAFT, reissued.status)
    }

    @Test
    fun `the regular invoice leaves out a fee already billed by a catch-up invoice of the month`() {
        val (parent, athlete) = parentWithAthlete()
        val enrollment = enroll(parent, athlete, activity(startDate = LocalDate.of(2026, 9, 1)), effectiveStart = LocalDate.of(2026, 9, 1))
        invoiceGenerationService.generateForParent(parent.id!!, "2026-09")
        invoiceGenerationService.generateCatchUpForEnrollments(listOf(enrollment.id!!), "2026-10").single()

        val regular = invoiceGenerationService.generateForParent(parent.id!!, "2026-10")

        assertEquals(null, regular)
    }

    /** An athlete in one activity last season and one this season, as a renewal leaves them. */
    private fun renewed(): Pair<Parent, Enrollment> {
        val (parent, athlete) = parentWithAthlete()
        val last = activity(LocalDate.of(2025, 9, 1), "TRAQUINAS", season = "2025/2026", price = "20.00")
        enroll(parent, athlete, last, effectiveStart = LocalDate.of(2025, 9, 1))
        val current = enroll(parent, athlete, activity(LocalDate.of(2026, 9, 1)), LocalDate.of(2026, 9, 1))
        return parent to current
    }

    private fun monthlyFees(invoice: Invoice): List<BigDecimal> =
        invoice.lineItems.filter { it.type == LineItemType.MONTHLY_FEE }.map { it.netAmount }

    @Test
    fun `last season's activity earns no multi-activity discount this season`() {
        val (parent, _) = renewed()

        val october = invoiceGenerationService.generateForParent(parent.id!!, "2026-10")!!

        assertEquals(listOf(BigDecimal("30.00")), monthlyFees(october))
    }

    @Test
    fun `next season's activity changes nothing in what this season still bills`() {
        val (parent, _) = renewed()

        val june = invoiceGenerationService.generateForParent(parent.id!!, "2026-06")!!

        assertEquals(listOf(BigDecimal("20.00")), monthlyFees(june))
    }

    @Test
    fun `an off-cycle invoice counts only the season it bills`() {
        val (_, current) = renewed()

        val catchUp = invoiceGenerationService.generateCatchUpForEnrollments(listOf(current.id!!), "2026-10").single()

        assertEquals(listOf(BigDecimal("30.00")), monthlyFees(catchUp))
    }

    @Test
    fun `two activities in the season billed still get the multi-activity discount`() {
        val (parent, current) = renewed()
        val second = activity(LocalDate.of(2026, 9, 1), "BENJAMINS", price = "40.00")
        enroll(parent, current.athlete, second, effectiveStart = LocalDate.of(2026, 9, 1))

        val october = invoiceGenerationService.generateForParent(parent.id!!, "2026-10")!!

        assertEquals(listOf(BigDecimal("27.00"), BigDecimal("36.00")), monthlyFees(october).sorted())
    }

    private fun withFixedFee(athlete: Athlete, amount: String): Athlete =
        athleteRepository.save(athlete.apply { feeOverrideAmount = BigDecimal(amount) })

    @Test
    fun `an athlete on a fixed fee who adds an activity mid-month pays no extra monthly fee`() {
        val (parent, athlete) = parentWithAthlete()
        withFixedFee(athlete, "20.00")
        enroll(parent, athlete, activity(startDate = LocalDate.of(2026, 9, 1)), effectiveStart = LocalDate.of(2026, 9, 1))
        val october = invoiceGenerationService.generateForParent(parent.id!!, "2026-10")!!
        assertEquals(0, BigDecimal("20.00").compareTo(october.lineItems.single { it.type == LineItemType.MONTHLY_FEE }.amount))
        val added = enroll(parent, athlete, activity(LocalDate.of(2026, 9, 1), level = "BENJAMINS"), LocalDate.of(2026, 10, 5))

        val catchUp = invoiceGenerationService.generateCatchUpForEnrollments(listOf(added.id!!), "2026-10")

        assertEquals(0, catchUp.flatMap { it.lineItems }.count { it.type == LineItemType.MONTHLY_FEE })
    }

    @Test
    fun `a new athlete on a fixed fee pays it once on the catch-up invoice and not again that month`() {
        val (parent, athlete) = parentWithAthlete()
        withFixedFee(athlete, "20.00")
        val enrollment = enroll(parent, athlete, activity(startDate = LocalDate.of(2026, 9, 1)), effectiveStart = LocalDate.of(2026, 10, 5))

        val catchUp = invoiceGenerationService.generateCatchUpForEnrollments(listOf(enrollment.id!!), "2026-10").single()
        invoiceRepository.flush()
        val regular = invoiceGenerationService.generateForParent(parent.id!!, "2026-10")

        // 20 fixed fee + 15 insurance + 10 enrollment
        assertEquals(0, BigDecimal("45.00").compareTo(catchUp.grossAmount))
        assertEquals(null, regular)
    }

    @Test
    fun `an athlete on a fixed fee pays no monthly fee while every activity is suspended`() {
        val (parent, athlete) = parentWithAthlete()
        withFixedFee(athlete, "20.00")
        val enrollment = enroll(parent, athlete, activity(startDate = LocalDate.of(2026, 9, 1)), effectiveStart = LocalDate.of(2026, 9, 1))
        invoiceGenerationService.generateForParent(parent.id!!, "2026-09")
        feeSuspensionService.createForEnrollment(enrollment.id!!, LocalDate.of(2026, 10, 1), null, "Lesão")

        val october = invoiceGenerationService.generateForParent(parent.id!!, "2026-10")

        assertEquals(null, october)
    }

    @Test
    fun `a catch-up invoice leaves out a fee the month's regular invoice already billed`() {
        val (parent, athlete) = parentWithAthlete()
        val enrollment = enroll(parent, athlete, activity(startDate = LocalDate.of(2026, 9, 1)), effectiveStart = LocalDate.of(2026, 10, 1))
        invoiceGenerationService.generateForParent(parent.id!!, "2026-10")!!
        invoiceRepository.flush()

        val catchUp = invoiceGenerationService.generateCatchUpForEnrollments(listOf(enrollment.id!!), "2026-10")

        assertEquals(emptyList<Any>(), catchUp)
    }
}
