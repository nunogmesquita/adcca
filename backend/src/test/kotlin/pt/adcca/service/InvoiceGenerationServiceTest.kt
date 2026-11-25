package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.junit.jupiter.MockitoSettings
import org.mockito.kotlin.any
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.eq
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import org.mockito.quality.Strictness
import pt.adcca.controller.dto.FeeBreakdownResponse
import pt.adcca.model.Activity
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.EquipmentOrder
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.FeriasDesportivasEnrollment
import pt.adcca.model.FeriasDesportivasEnrollmentStatus
import pt.adcca.model.Invoice
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.InvoiceLineItemRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentRepository

@ExtendWith(MockitoExtension::class)
@MockitoSettings(strictness = Strictness.LENIENT)
class InvoiceGenerationServiceTest {

    @InjectMocks
    private lateinit var service: InvoiceGenerationService

    @Mock
    private lateinit var invoiceRepository: InvoiceRepository
    @Mock
    private lateinit var invoiceLineItemRepository: InvoiceLineItemRepository
    @Mock
    private lateinit var parentRepository: ParentRepository
    @Mock
    private lateinit var athleteRepository: AthleteRepository
    @Mock
    private lateinit var enrollmentRepository: EnrollmentRepository
    @Mock
    private lateinit var feeCalculationService: FeeCalculationService
    @Mock
    private lateinit var settingsService: SettingsService
    @Mock
    private lateinit var feeSuspensionService: FeeSuspensionService
    @Mock
    private lateinit var parentCreditService: ParentCreditService
    @Mock
    private lateinit var equipmentOrderService: EquipmentOrderService
    @Mock
    private lateinit var feriasDesportivasEnrollmentService: FeriasDesportivasEnrollmentService
    @Mock
    private lateinit var coloniasEnrollmentService: ColoniasEnrollmentService

    @org.junit.jupiter.api.BeforeEach
    fun noPriorSeasonCharges() {
        whenever(invoiceLineItemRepository.sumSeasonCharge(any(), any(), any())).thenReturn(BigDecimal.ZERO)
    }

    private fun createParent(): Parent {
        val p = Parent(name = "Maria", email = "m@test.com", relation = ParentRelation.MAE)
        p.id = UUID.randomUUID()
        p.createdAt = Instant.now()
        p.updatedAt = Instant.now()
        return p
    }

    private fun createAthlete(parent: Parent, name: String = "Tomás"): Athlete {
        val a = Athlete(name = name, birthDate = LocalDate.of(2015, 5, 10), gender = Gender.M,
            isCaldinhasStudent = true, parent = parent)
        a.id = UUID.randomUUID()
        a.createdAt = Instant.now()
        a.updatedAt = Instant.now()
        return a
    }

    private fun createActivity(sport: String = "Futsal", price: BigDecimal = BigDecimal("30.00")): Activity {
        val a = Activity(sport = sport, level = "PETIZES", season = "2026/2027", price = price, location = "Pavilhão")
        a.id = UUID.randomUUID()
        return a
    }

    private fun createEnrollment(athlete: Athlete, parent: Parent, activity: Activity): Enrollment {
        val sub = EnrollmentSubmission(athlete = athlete, parent = parent, season = "2026/2027",
            consentCancel = true, consentData = true)
        sub.id = UUID.randomUUID()
        sub.createdAt = Instant.now()
        sub.updatedAt = Instant.now()
        val e = Enrollment(submission = sub, athlete = athlete, activity = activity)
        e.id = UUID.randomUUID()
        e.createdAt = Instant.now()
        e.updatedAt = Instant.now()
        return e
    }

    private fun stubCommon(parent: Parent, athletes: List<Athlete>, month: String = "2026-10") {
        whenever(invoiceRepository.findLiveRegular(parent.id!!, month)).thenReturn(null)
        whenever(parentRepository.findById(parent.id!!)).thenReturn(Optional.of(parent))
        whenever(feeSuspensionService.isParentSuspended(eq(parent.id!!), any())).thenReturn(false)
        whenever(athleteRepository.findByParentIdAndDeletedAtIsNull(parent.id!!)).thenReturn(athletes)
        whenever(settingsService.getSettings()).thenReturn(AssociationSettings())
        whenever(feeCalculationService.resolveDiscountContext(any(), any())).thenReturn(
            DiscountContext(activeEnrollmentCount = 1, hasSibling = false, isCoachChild = false),
        )
        whenever(equipmentOrderService.listBillable(parent.id!!, month)).thenReturn(emptyList())
        whenever(feriasDesportivasEnrollmentService.listByParentAndMonth(parent.id!!, month))
            .thenReturn(emptyList())
        whenever(coloniasEnrollmentService.listByParent(parent.id!!)).thenReturn(emptyList())
        whenever(parentCreditService.applyToInvoice(eq(parent.id!!), any(), any())).thenReturn(BigDecimal.ZERO)
        whenever(invoiceRepository.save(any<Invoice>())).thenAnswer { it.arguments[0] }
    }

    @Test
    fun `returns existing invoice if already generated`() {
        val parent = createParent()
        val existing = Invoice(parent = parent, referenceMonth = "2026-10",
            grossAmount = BigDecimal("30.00"), netAmount = BigDecimal("30.00"))
        existing.id = UUID.randomUUID()
        whenever(invoiceRepository.findLiveRegular(parent.id!!, "2026-10")).thenReturn(existing)

        val result = service.generateForParent(parent.id!!, "2026-10")

        assertEquals(existing.id, result?.id)
    }

    @Test
    fun `a suspended parent is not billed activity fees but still pays for equipment`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        stubCommon(parent, listOf(athlete))
        whenever(feeSuspensionService.isParentSuspended(eq(parent.id!!), any())).thenReturn(true)
        val order = EquipmentOrder(
            athlete = athlete, parent = parent, items = emptyList(),
            totalAmount = BigDecimal("45.00"), billingMonth = "2026-10",
            status = EquipmentOrderStatus.PENDING,
        ).also { it.id = UUID.randomUUID() }
        whenever(equipmentOrderService.listBillable(parent.id!!, "2026-10")).thenReturn(listOf(order))

        val result = service.generateForParent(parent.id!!, "2026-10")

        assertNotNull(result)
        assertEquals(0, BigDecimal("45.00").compareTo(result!!.grossAmount))
        assertEquals(0, result.lineItems.count { it.type == LineItemType.MONTHLY_FEE })
        // The suspension skips the athletes' fees entirely: their enrollments are never looked at.
        verify(enrollmentRepository, never()).findByAthleteId(athlete.id!!)
    }

    @Test
    fun `a suspended parent with only activity fees gets no invoice`() {
        val parent = createParent()
        stubCommon(parent, listOf(createAthlete(parent)))
        whenever(feeSuspensionService.isParentSuspended(eq(parent.id!!), any())).thenReturn(true)

        assertNull(service.generateForParent(parent.id!!, "2026-10"))
    }

    @Test
    fun `returns null when no charges exist`() {
        val parent = createParent()
        stubCommon(parent, emptyList())

        val result = service.generateForParent(parent.id!!, "2026-10")

        assertNull(result)
    }

    @Test
    fun `generates invoice with monthly fee line item`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity()
        val enrollment = createEnrollment(athlete, parent, activity)

        stubCommon(parent, listOf(athlete))
        whenever(feeSuspensionService.isAthleteSuspended(eq(athlete.id!!), any())).thenReturn(false)
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(feeSuspensionService.isEnrollmentSuspended(eq(enrollment.id!!), any())).thenReturn(false)
        whenever(feeCalculationService.computeFeeBreakdown(any(), any(), any(), any(), any(), any()))
            .thenReturn(FeeBreakdownResponse(
                basePrice = BigDecimal("30.00"), discounts = emptyList(), totalMonthlyFee = BigDecimal("30.00"),
            ))

        val result = service.generateForParent(parent.id!!, "2026-10")

        assertNotNull(result)
        assertEquals(0, BigDecimal("30.00").compareTo(result!!.grossAmount))
        val monthlyItems = result.lineItems.filter { it.type == LineItemType.MONTHLY_FEE }
        assertEquals(1, monthlyItems.size)
        assertEquals("Futsal - PETIZES (Tomás)", monthlyItems[0].description)
    }

    @Test
    fun `a discounted monthly fee keeps the fee before discount and the discount apart`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val enrollment = createEnrollment(athlete, parent, createActivity())

        stubCommon(parent, listOf(athlete))
        whenever(feeSuspensionService.isAthleteSuspended(eq(athlete.id!!), any())).thenReturn(false)
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(feeSuspensionService.isEnrollmentSuspended(eq(enrollment.id!!), any())).thenReturn(false)
        whenever(feeCalculationService.computeFeeBreakdown(any(), any(), any(), any(), any(), any()))
            .thenReturn(FeeBreakdownResponse(
                basePrice = BigDecimal("30.00"), discounts = emptyList(), totalMonthlyFee = BigDecimal("27.00"),
                billedBase = BigDecimal("30.00"),
            ))

        val result = service.generateForParent(parent.id!!, "2026-10")!!

        val line = result.lineItems.single { it.type == LineItemType.MONTHLY_FEE }
        assertEquals(0, BigDecimal("30.00").compareTo(line.amount))
        assertEquals(0, BigDecimal("3.00").compareTo(line.discount))
        assertEquals(0, BigDecimal("27.00").compareTo(line.netAmount))
        // The bill still asks for the discounted fee.
        assertEquals(0, BigDecimal("27.00").compareTo(result.grossAmount))
    }

    @Test
    fun `adds insurance and enrollment fee on the season September invoice`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity()
        activity.insuranceFee = BigDecimal("15.00")
        activity.annualEnrollmentFee = BigDecimal("10.00")
        val enrollment = createEnrollment(athlete, parent, activity)

        stubCommon(parent, listOf(athlete), month = "2026-09")
        whenever(feeSuspensionService.isAthleteSuspended(eq(athlete.id!!), any())).thenReturn(false)
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(feeSuspensionService.isEnrollmentSuspended(eq(enrollment.id!!), any())).thenReturn(false)
        whenever(feeCalculationService.computeFeeBreakdown(any(), any(), any(), any(), any(), any()))
            .thenReturn(FeeBreakdownResponse(
                basePrice = BigDecimal("30.00"), discounts = emptyList(), totalMonthlyFee = BigDecimal("30.00"),
            ))

        val result = service.generateForParent(parent.id!!, "2026-09")

        assertNotNull(result)
        // 30 + 15 + 10 = 55
        assertEquals(0, BigDecimal("55.00").compareTo(result!!.grossAmount))
        assertEquals(1, result.lineItems.count { it.type == LineItemType.INSURANCE })
        assertEquals(1, result.lineItems.count { it.type == LineItemType.ENROLLMENT_FEE })
    }

    @Test
    fun `a 100 percent discount waives the insurance and enrollment fee`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity()
        activity.insuranceFee = BigDecimal("15.00")
        activity.annualEnrollmentFee = BigDecimal("10.00")
        val enrollment = createEnrollment(athlete, parent, activity)

        stubCommon(parent, listOf(athlete), month = "2026-09")
        whenever(feeSuspensionService.isAthleteSuspended(eq(athlete.id!!), any())).thenReturn(false)
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(feeSuspensionService.isEnrollmentSuspended(eq(enrollment.id!!), any())).thenReturn(false)
        whenever(feeCalculationService.computeFeeBreakdown(any(), any(), any(), any(), any(), any()))
            .thenReturn(FeeBreakdownResponse(basePrice = BigDecimal("30.00"), discounts = emptyList(), totalMonthlyFee = BigDecimal.ZERO))
        whenever(feeCalculationService.waivesInitialFees(any(), any())).thenReturn(true)

        val result = service.generateForParent(parent.id!!, "2026-09")

        // Nothing to bill at all: no monthly fee, no Seguro, no Taxa de inscrição.
        assertEquals(0, result?.lineItems?.count { it.type == LineItemType.INSURANCE || it.type == LineItemType.ENROLLMENT_FEE } ?: 0)
    }

    @Test
    fun `adds initial fees on the first invoice of a mid-season joiner`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity()
        activity.insuranceFee = BigDecimal("15.00")
        activity.annualEnrollmentFee = BigDecimal("10.00")
        val enrollment = createEnrollment(athlete, parent, activity)

        stubCommon(parent, listOf(athlete)) // month defaults to 2026-10
        whenever(feeSuspensionService.isAthleteSuspended(eq(athlete.id!!), any())).thenReturn(false)
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(feeSuspensionService.isEnrollmentSuspended(eq(enrollment.id!!), any())).thenReturn(false)
        whenever(feeCalculationService.computeFeeBreakdown(any(), any(), any(), any(), any(), any()))
            .thenReturn(FeeBreakdownResponse(
                basePrice = BigDecimal("30.00"), discounts = emptyList(), totalMonthlyFee = BigDecimal("30.00"),
            ))

        whenever(invoiceLineItemRepository.sumSeasonCharge(any(), any(), any())).thenReturn(BigDecimal.ZERO)

        val result = service.generateForParent(parent.id!!, "2026-10")

        assertNotNull(result)
        // Joined in October and never charged: the October invoice carries the season's initial fees.
        assertEquals(1, result!!.lineItems.count { it.type == LineItemType.INSURANCE })
        assertEquals(1, result.lineItems.count { it.type == LineItemType.ENROLLMENT_FEE })
        assertEquals(0, BigDecimal("55.00").compareTo(result.grossAmount))
    }

    @Test
    fun `skips insurance if already charged in prior invoice`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity()
        activity.insuranceFee = BigDecimal("15.00")
        val enrollment = createEnrollment(athlete, parent, activity)

        stubCommon(parent, listOf(athlete), month = "2026-09")
        whenever(feeSuspensionService.isAthleteSuspended(eq(athlete.id!!), any())).thenReturn(false)
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(feeSuspensionService.isEnrollmentSuspended(eq(enrollment.id!!), any())).thenReturn(false)

        // Simulate a prior insurance charge for this athlete+season.
        whenever(
            invoiceLineItemRepository.sumSeasonCharge(eq(athlete.id!!), eq(activity.season), eq(LineItemType.INSURANCE)),
        ).thenReturn(BigDecimal("15.00"))
        whenever(feeCalculationService.computeFeeBreakdown(any(), any(), any(), any(), any(), any()))
            .thenReturn(FeeBreakdownResponse(
                basePrice = BigDecimal("30.00"), discounts = emptyList(), totalMonthlyFee = BigDecimal("30.00"),
            ))

        val result = service.generateForParent(parent.id!!, "2026-09")

        assertEquals(0, result!!.lineItems.count { it.type == LineItemType.INSURANCE })
    }

    @Test
    fun `skips suspended athlete`() {
        val parent = createParent()
        val athlete = createAthlete(parent)

        stubCommon(parent, listOf(athlete))
        whenever(feeSuspensionService.isAthleteSuspended(eq(athlete.id!!), any())).thenReturn(true)

        val result = service.generateForParent(parent.id!!, "2026-10")

        assertNull(result)
    }

    @Test
    fun `skips suspended enrollment`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity()
        val enrollment = createEnrollment(athlete, parent, activity)

        stubCommon(parent, listOf(athlete))
        whenever(feeSuspensionService.isAthleteSuspended(eq(athlete.id!!), any())).thenReturn(false)
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(feeSuspensionService.isEnrollmentSuspended(eq(enrollment.id!!), any())).thenReturn(true)

        val result = service.generateForParent(parent.id!!, "2026-10")

        assertNull(result)
    }

    @Test
    fun `applies credit and reduces net amount`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity()
        val enrollment = createEnrollment(athlete, parent, activity)

        stubCommon(parent, listOf(athlete))
        whenever(feeSuspensionService.isAthleteSuspended(eq(athlete.id!!), any())).thenReturn(false)
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(feeSuspensionService.isEnrollmentSuspended(eq(enrollment.id!!), any())).thenReturn(false)
        whenever(feeCalculationService.computeFeeBreakdown(any(), any(), any(), any(), any(), any()))
            .thenReturn(FeeBreakdownResponse(
                basePrice = BigDecimal("30.00"), discounts = emptyList(), totalMonthlyFee = BigDecimal("30.00"),
            ))
        // Override credit to return 10
        whenever(parentCreditService.applyToInvoice(eq(parent.id!!), any(), any())).thenReturn(BigDecimal("10.00"))

        val result = service.generateForParent(parent.id!!, "2026-10")

        assertNotNull(result)
        assertEquals(0, BigDecimal("30.00").compareTo(result!!.grossAmount))
        assertEquals(0, BigDecimal("10.00").compareTo(result.creditApplied))
        assertEquals(0, BigDecimal("20.00").compareTo(result.netAmount))
    }

    @Test
    fun `includes equipment order in invoice`() {
        val parent = createParent()
        val athlete = createAthlete(parent)

        stubCommon(parent, listOf(athlete))
        whenever(feeSuspensionService.isAthleteSuspended(eq(athlete.id!!), any())).thenReturn(false)
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(emptyList())

        val order = EquipmentOrder(
            athlete = athlete, parent = parent, items = emptyList(),
            totalAmount = BigDecimal("45.00"), billingMonth = "2026-10",
            status = EquipmentOrderStatus.PENDING,
        )
        order.id = UUID.randomUUID()
        whenever(equipmentOrderService.listBillable(parent.id!!, "2026-10")).thenReturn(listOf(order))

        val result = service.generateForParent(parent.id!!, "2026-10")

        assertNotNull(result)
        assertEquals(0, BigDecimal("45.00").compareTo(result!!.grossAmount))
        assertEquals(1, result.lineItems.count { it.type == LineItemType.EQUIPMENT })
        assertEquals(pt.adcca.model.PaymentStatus.INVOICED, order.paymentStatus)
    }

    @Test
    fun `bills an equipment order's override amount and skips cancelled orders`() {
        val parent = createParent()
        val athlete = createAthlete(parent)

        stubCommon(parent, listOf(athlete))
        whenever(feeSuspensionService.isAthleteSuspended(eq(athlete.id!!), any())).thenReturn(false)
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(emptyList())

        val discounted = EquipmentOrder(
            athlete = athlete, parent = parent, items = emptyList(),
            totalAmount = BigDecimal("45.00"), billingMonth = "2026-10",
            status = EquipmentOrderStatus.PENDING,
        ).also { it.id = UUID.randomUUID(); it.overrideAmount = BigDecimal("30.00") }
        val cancelled = EquipmentOrder(
            athlete = athlete, parent = parent, items = emptyList(),
            totalAmount = BigDecimal("20.00"), billingMonth = "2026-10",
            status = EquipmentOrderStatus.CANCELLED,
        ).also { it.id = UUID.randomUUID() }
        whenever(equipmentOrderService.listBillable(parent.id!!, "2026-10"))
            .thenReturn(listOf(discounted, cancelled))

        val result = service.generateForParent(parent.id!!, "2026-10")

        assertNotNull(result)
        assertEquals(0, BigDecimal("30.00").compareTo(result!!.grossAmount))
        assertEquals(1, result.lineItems.count { it.type == LineItemType.EQUIPMENT })
    }

    @Test
    fun `includes ferias desportivas in invoice`() {
        val parent = createParent()

        stubCommon(parent, emptyList())

        val fdEdition = pt.adcca.model.FeriasDesportivasEdition(
            name = "Test", type = pt.adcca.model.FeriasDesportivasType.SUMMER,
            startDate = LocalDate.of(2026, 7, 1), endDate = LocalDate.of(2026, 7, 15),
            season = "2025/2026",
        )
        fdEdition.id = UUID.randomUUID()
        val fdEnrollment = FeriasDesportivasEnrollment(
            edition = fdEdition, parent = parent, childName = "João",
            childBirthDate = LocalDate.of(2015, 3, 10), isAdccaAthlete = true,
            selectedTiers = emptyList(), totalAmount = BigDecimal("75.00"),
            billingMonth = "2026-10", status = FeriasDesportivasEnrollmentStatus.PENDING,
        )
        fdEnrollment.id = UUID.randomUUID()
        whenever(feriasDesportivasEnrollmentService.listByParentAndMonth(parent.id!!, "2026-10"))
            .thenReturn(listOf(fdEnrollment))

        val result = service.generateForParent(parent.id!!, "2026-10")

        assertNotNull(result)
        assertEquals(0, BigDecimal("75.00").compareTo(result!!.grossAmount))
        assertEquals(1, result.lineItems.count { it.type == LineItemType.FERIAS_DESPORTIVAS })
    }

    @Test
    fun `uses athlete fee override as single line item`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        athlete.feeOverrideAmount = BigDecimal("20.00")
        val activity = createActivity()
        val enrollment = createEnrollment(athlete, parent, activity)

        stubCommon(parent, listOf(athlete))
        whenever(feeSuspensionService.isAthleteSuspended(eq(athlete.id!!), any())).thenReturn(false)
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(feeSuspensionService.isEnrollmentSuspended(eq(enrollment.id!!), any())).thenReturn(false)

        val result = service.generateForParent(parent.id!!, "2026-10")

        assertNotNull(result)
        val feeItems = result!!.lineItems.filter { it.type == LineItemType.MONTHLY_FEE }
        assertEquals(1, feeItems.size)
        assertEquals(0, BigDecimal("20.00").compareTo(feeItems[0].amount))
        assertEquals("Mensalidade Tomás (valor fixado)", feeItems[0].description)
    }

    @Test
    fun `a fixed fee of zero bills no monthly fee`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        athlete.feeOverrideAmount = BigDecimal.ZERO
        val enrollment = createEnrollment(athlete, parent, createActivity())

        stubCommon(parent, listOf(athlete))
        whenever(feeSuspensionService.isAthleteSuspended(eq(athlete.id!!), any())).thenReturn(false)
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(feeSuspensionService.isEnrollmentSuspended(eq(enrollment.id!!), any())).thenReturn(false)

        val result = service.generateForParent(parent.id!!, "2026-10")

        assertEquals(0, result?.lineItems?.count { it.type == LineItemType.MONTHLY_FEE } ?: 0)
        verify(feeCalculationService, never()).computeFeeBreakdown(any(), any(), any(), any(), any(), any())
    }

    @Test
    fun `charges annual enrollment fee again in a new season`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        // New-season activity: same sport, different season.
        val activity = createActivity()
        activity.season = "2027/2028"
        activity.annualEnrollmentFee = BigDecimal("10.00")
        val enrollment = createEnrollment(athlete, parent, activity)

        // Billed on the new season's September.
        stubCommon(parent, listOf(athlete), month = "2027-09")
        whenever(feeSuspensionService.isAthleteSuspended(eq(athlete.id!!), any())).thenReturn(false)
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(feeSuspensionService.isEnrollmentSuspended(eq(enrollment.id!!), any())).thenReturn(false)
        // Prior season was charged, but the new season has no prior charge.
        whenever(
            invoiceLineItemRepository.sumSeasonCharge(eq(athlete.id!!), eq("2027/2028"), eq(LineItemType.ENROLLMENT_FEE)),
        ).thenReturn(BigDecimal.ZERO)
        whenever(feeCalculationService.computeFeeBreakdown(any(), any(), any(), any(), any(), any()))
            .thenReturn(
                FeeBreakdownResponse(
                    basePrice = BigDecimal("30.00"), discounts = emptyList(), totalMonthlyFee = BigDecimal("30.00"),
                ),
            )

        val result = service.generateForParent(parent.id!!, "2027-09")

        assertNotNull(result)
        assertEquals(1, result!!.lineItems.count { it.type == LineItemType.ENROLLMENT_FEE })
    }

    @Test
    fun `passes the invoice reference month to the fee calculation`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity()
        val enrollment = createEnrollment(athlete, parent, activity)

        stubCommon(parent, listOf(athlete))
        whenever(feeSuspensionService.isAthleteSuspended(eq(athlete.id!!), any())).thenReturn(false)
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(feeSuspensionService.isEnrollmentSuspended(eq(enrollment.id!!), any())).thenReturn(false)
        whenever(feeCalculationService.computeFeeBreakdown(any(), any(), any(), any(), any(), any()))
            .thenReturn(FeeBreakdownResponse(
                basePrice = BigDecimal("30.00"), discounts = emptyList(), totalMonthlyFee = BigDecimal("30.00"),
            ))

        service.generateForParent(parent.id!!, "2026-10")

        val monthCaptor = argumentCaptor<java.time.YearMonth>()
        verify(feeCalculationService).computeFeeBreakdown(
            any(), any(), any(), any(), any(), monthCaptor.capture(),
        )
        assertEquals(java.time.YearMonth.of(2026, 10), monthCaptor.firstValue)
    }

    @Test
    fun `no monthly fee line when proration reduces the fee to zero`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity()
        // September so the insurance line keeps the invoice non-empty, isolating the missing
        // monthly-fee line for a mid/late joiner whose join-month fee prorates to zero.
        activity.insuranceFee = BigDecimal("15.00")
        val enrollment = createEnrollment(athlete, parent, activity)

        stubCommon(parent, listOf(athlete), month = "2026-09")
        whenever(feeSuspensionService.isAthleteSuspended(eq(athlete.id!!), any())).thenReturn(false)
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(feeSuspensionService.isEnrollmentSuspended(eq(enrollment.id!!), any())).thenReturn(false)
        // A late joiner's effective start month prorates to zero.
        whenever(feeCalculationService.computeFeeBreakdown(any(), any(), any(), any(), any(), any()))
            .thenReturn(FeeBreakdownResponse(
                basePrice = BigDecimal("30.00"), discounts = emptyList(), totalMonthlyFee = BigDecimal.ZERO,
            ))

        val result = service.generateForParent(parent.id!!, "2026-09")

        assertNotNull(result)
        assertEquals(0, result!!.lineItems.count { it.type == LineItemType.MONTHLY_FEE })
        assertEquals(1, result.lineItems.count { it.type == LineItemType.INSURANCE })
    }

    // --- One insurance / enrollment fee per athlete and season ---

    private fun stubSeptemberBatch(parent: Parent, athlete: Athlete, enrollments: List<Enrollment>) {
        stubCommon(parent, listOf(athlete), month = "2026-09")
        whenever(feeSuspensionService.isAthleteSuspended(eq(athlete.id!!), any())).thenReturn(false)
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(enrollments)
        whenever(feeSuspensionService.isEnrollmentSuspended(any(), any())).thenReturn(false)
        whenever(feeCalculationService.computeFeeBreakdown(any(), any(), any(), any(), any(), any()))
            .thenReturn(FeeBreakdownResponse(
                basePrice = BigDecimal("30.00"), discounts = emptyList(), totalMonthlyFee = BigDecimal("30.00"),
            ))
    }

    @Test
    fun `an athlete in two activities pays only the highest insurance and enrollment fee`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val futsal = createActivity("Futsal").apply {
            insuranceFee = BigDecimal("10.00")
            annualEnrollmentFee = BigDecimal("20.00")
        }
        val ginastica = createActivity("Ginástica").apply {
            insuranceFee = BigDecimal("15.00")
            annualEnrollmentFee = BigDecimal("12.00")
        }
        stubSeptemberBatch(
            parent, athlete, listOf(createEnrollment(athlete, parent, futsal), createEnrollment(athlete, parent, ginastica)),
        )

        val result = service.generateForParent(parent.id!!, "2026-09")!!

        val insurance = result.lineItems.filter { it.type == LineItemType.INSURANCE }
        val enrollmentFee = result.lineItems.filter { it.type == LineItemType.ENROLLMENT_FEE }
        assertEquals(1, insurance.size)
        assertEquals(0, BigDecimal("15.00").compareTo(insurance[0].amount))
        assertEquals(1, enrollmentFee.size)
        assertEquals(0, BigDecimal("20.00").compareTo(enrollmentFee[0].amount))
    }

    @Test
    fun `a dearer activity only adds the difference to what the season already charged`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity().apply { insuranceFee = BigDecimal("15.00") }
        stubSeptemberBatch(parent, athlete, listOf(createEnrollment(athlete, parent, activity)))
        whenever(
            invoiceLineItemRepository.sumSeasonCharge(eq(athlete.id!!), eq(activity.season), eq(LineItemType.INSURANCE)),
        ).thenReturn(BigDecimal("10.00"))

        val result = service.generateForParent(parent.id!!, "2026-09")!!

        val insurance = result.lineItems.single { it.type == LineItemType.INSURANCE }
        assertEquals(0, BigDecimal("5.00").compareTo(insurance.amount))
    }

    @Test
    fun `a cheaper activity adds nothing once a dearer one was charged`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity().apply { insuranceFee = BigDecimal("10.00") }
        stubSeptemberBatch(parent, athlete, listOf(createEnrollment(athlete, parent, activity)))
        whenever(
            invoiceLineItemRepository.sumSeasonCharge(eq(athlete.id!!), eq(activity.season), eq(LineItemType.INSURANCE)),
        ).thenReturn(BigDecimal("15.00"))

        val result = service.generateForParent(parent.id!!, "2026-09")!!

        assertEquals(0, result.lineItems.count { it.type == LineItemType.INSURANCE })
    }

    // --- Off-cycle catch-up invoice ---

    @Test
    fun `catch-up invoice covers only the enrollment prorated fee and initial fees`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity()
        activity.insuranceFee = BigDecimal("15.00")
        activity.annualEnrollmentFee = BigDecimal("10.00")
        val enrollment = createEnrollment(athlete, parent, activity)

        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(settingsService.getSettings()).thenReturn(AssociationSettings())
        whenever(feeCalculationService.resolveDiscountContext(any(), any())).thenReturn(
            DiscountContext(activeEnrollmentCount = 1, hasSibling = false, isCoachChild = false),
        )
        whenever(parentCreditService.applyToInvoice(eq(parent.id!!), any(), any())).thenReturn(BigDecimal.ZERO)
        whenever(invoiceRepository.save(any<Invoice>())).thenAnswer { it.arguments[0] }
        // Mid-month (HALF) join in October: 30 -> 15 monthly + 15 insurance + 10 enrollment = 40.
        whenever(feeCalculationService.computeFeeBreakdown(any(), any(), any(), any(), any(), any()))
            .thenReturn(FeeBreakdownResponse(
                basePrice = BigDecimal("30.00"), discounts = emptyList(), totalMonthlyFee = BigDecimal("15.00"),
            ))

        val result = service.generateCatchUpForEnrollments(listOf(enrollment.id!!), "2026-10").singleOrNull()

        assertNotNull(result)
        assertEquals(true, result!!.offCycle)
        assertEquals(0, BigDecimal("40.00").compareTo(result.grossAmount))
        assertEquals(1, result.lineItems.count { it.type == LineItemType.MONTHLY_FEE })
        assertEquals(1, result.lineItems.count { it.type == LineItemType.INSURANCE })
        assertEquals(1, result.lineItems.count { it.type == LineItemType.ENROLLMENT_FEE })
    }

    @Test
    fun `catch-up invoice returns null for a non-active enrollment`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity()
        val enrollment = createEnrollment(athlete, parent, activity)
        enrollment.status = pt.adcca.model.EnrollmentStatus.WAITLISTED

        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))

        val result = service.generateCatchUpForEnrollments(listOf(enrollment.id!!), "2026-10").singleOrNull()

        assertNull(result)
    }

    @Test
    fun `catch-up invoice forces initial fees outside September`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity() // season 2026/2027 -> September is 2026-09
        activity.insuranceFee = BigDecimal("15.00")
        val enrollment = createEnrollment(athlete, parent, activity)

        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(settingsService.getSettings()).thenReturn(AssociationSettings())
        whenever(feeCalculationService.resolveDiscountContext(any(), any())).thenReturn(
            DiscountContext(activeEnrollmentCount = 1, hasSibling = false, isCoachChild = false),
        )
        whenever(parentCreditService.applyToInvoice(eq(parent.id!!), any(), any())).thenReturn(BigDecimal.ZERO)
        whenever(invoiceRepository.save(any<Invoice>())).thenAnswer { it.arguments[0] }
        whenever(feeCalculationService.computeFeeBreakdown(any(), any(), any(), any(), any(), any()))
            .thenReturn(FeeBreakdownResponse(
                basePrice = BigDecimal("30.00"), discounts = emptyList(), totalMonthlyFee = BigDecimal("30.00"),
            ))

        // October catch-up (not September) still charges the insurance initial fee.
        val result = service.generateCatchUpForEnrollments(listOf(enrollment.id!!), "2026-10").singleOrNull()

        assertNotNull(result)
        assertEquals(1, result!!.lineItems.count { it.type == LineItemType.INSURANCE })
    }

    @Test
    fun `enrollments activated together share one catch-up invoice with a single set of initial fees`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val futsal = createActivity("Futsal").apply { insuranceFee = BigDecimal("10.00") }
        val ginastica = createActivity("Ginástica").apply { insuranceFee = BigDecimal("15.00") }
        val first = createEnrollment(athlete, parent, futsal)
        val second = createEnrollment(athlete, parent, ginastica)

        stubCatchUp(first, second)
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(first, second))

        val result = service.generateCatchUpForEnrollments(listOf(first.id!!, second.id!!), "2026-10")

        val invoice = result.single()
        assertEquals(2, invoice.lineItems.count { it.type == LineItemType.MONTHLY_FEE })
        val insurance = invoice.lineItems.single { it.type == LineItemType.INSURANCE }
        assertEquals(0, BigDecimal("15.00").compareTo(insurance.amount))
        // 2 x 15 monthly + 15 insurance
        assertEquals(0, BigDecimal("45.00").compareTo(invoice.grossAmount))
    }

    @Test
    fun `catch-up enrollments of different parents get one invoice each`() {
        val maria = createParent()
        val rui = createParent()
        val tomas = createAthlete(maria)
        val ines = createAthlete(rui, "Inês")
        val first = createEnrollment(tomas, maria, createActivity())
        val second = createEnrollment(ines, rui, createActivity("Ginástica"))

        stubCatchUp(first, second)
        whenever(enrollmentRepository.findByAthleteId(tomas.id!!)).thenReturn(listOf(first))
        whenever(enrollmentRepository.findByAthleteId(ines.id!!)).thenReturn(listOf(second))
        whenever(parentCreditService.applyToInvoice(eq(rui.id!!), any(), any())).thenReturn(BigDecimal.ZERO)

        val result = service.generateCatchUpForEnrollments(listOf(first.id!!, second.id!!), "2026-10")

        assertEquals(2, result.size)
        assertEquals(setOf(maria.id, rui.id), result.map { it.parent.id }.toSet())
    }

    @Test
    fun `a non-billable enrollment is left off the shared catch-up invoice`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val active = createEnrollment(athlete, parent, createActivity())
        val waitlisted = createEnrollment(athlete, parent, createActivity("Ginástica"))
            .apply { status = pt.adcca.model.EnrollmentStatus.WAITLISTED }

        stubCatchUp(active, waitlisted)
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(active, waitlisted))

        val result = service.generateCatchUpForEnrollments(listOf(active.id!!, waitlisted.id!!), "2026-10")

        assertEquals(1, result.single().lineItems.count { it.type == LineItemType.MONTHLY_FEE })
    }

    private fun stubCatchUp(vararg enrollments: Enrollment) {
        enrollments.forEach { whenever(enrollmentRepository.findById(it.id!!)).thenReturn(Optional.of(it)) }
        whenever(settingsService.getSettings()).thenReturn(AssociationSettings())
        whenever(feeCalculationService.resolveDiscountContext(any(), any())).thenReturn(
            DiscountContext(activeEnrollmentCount = 1, hasSibling = false, isCoachChild = false),
        )
        whenever(parentCreditService.applyToInvoice(any(), any(), any())).thenReturn(BigDecimal.ZERO)
        whenever(invoiceRepository.save(any<Invoice>())).thenAnswer { it.arguments[0] }
        whenever(feeCalculationService.computeFeeBreakdown(any(), any(), any(), any(), any(), any()))
            .thenReturn(FeeBreakdownResponse(
                basePrice = BigDecimal("15.00"), discounts = emptyList(), totalMonthlyFee = BigDecimal("15.00"),
            ))
    }

    // --- Season billing window (Sept-June) ---

    @Test
    fun `batch does not bill the monthly fee outside the season window`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity() // season 2026/2027 -> window Sep 2026 .. Jun 2027
        val enrollment = createEnrollment(athlete, parent, activity)

        // July 2027 is outside the window.
        stubCommon(parent, listOf(athlete), month = "2027-07")
        whenever(feeSuspensionService.isAthleteSuspended(eq(athlete.id!!), any())).thenReturn(false)
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(feeSuspensionService.isEnrollmentSuspended(eq(enrollment.id!!), any())).thenReturn(false)
        whenever(feeCalculationService.computeFeeBreakdown(any(), any(), any(), any(), any(), any()))
            .thenReturn(FeeBreakdownResponse(
                basePrice = BigDecimal("30.00"), discounts = emptyList(), totalMonthlyFee = BigDecimal("30.00"),
            ))

        val result = service.generateForParent(parent.id!!, "2027-07")

        // No charges at all off-season -> no invoice.
        assertNull(result)
    }

    @Test
    fun `batch bills the monthly fee in June, the last month of the season`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity() // season 2026/2027 -> June 2027 is the last billed month
        val enrollment = createEnrollment(athlete, parent, activity)

        stubCommon(parent, listOf(athlete), month = "2027-06")
        whenever(feeSuspensionService.isAthleteSuspended(eq(athlete.id!!), any())).thenReturn(false)
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(feeSuspensionService.isEnrollmentSuspended(eq(enrollment.id!!), any())).thenReturn(false)
        whenever(feeCalculationService.computeFeeBreakdown(any(), any(), any(), any(), any(), any()))
            .thenReturn(FeeBreakdownResponse(
                basePrice = BigDecimal("30.00"), discounts = emptyList(), totalMonthlyFee = BigDecimal("30.00"),
            ))

        val result = service.generateForParent(parent.id!!, "2027-06")

        assertNotNull(result)
        assertEquals(1, result!!.lineItems.count { it.type == LineItemType.MONTHLY_FEE })
        assertEquals(0, BigDecimal("30.00").compareTo(result.grossAmount))
    }

    @Test
    fun `catch-up invoice returns null off-season`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val activity = createActivity() // season 2026/2027 -> window Sep 2026 .. Jun 2027
        val enrollment = createEnrollment(athlete, parent, activity)

        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))

        val result = service.generateCatchUpForEnrollments(listOf(enrollment.id!!), "2027-08").singleOrNull()

        assertNull(result)
    }
}
