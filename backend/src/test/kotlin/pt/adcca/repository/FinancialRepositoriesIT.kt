package pt.adcca.repository

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import pt.adcca.IntegrationTestBase
import pt.adcca.model.ColoniaEdition
import pt.adcca.model.ColoniaEnrollment
import pt.adcca.model.ColoniaEnrollmentStatus
import pt.adcca.model.EquipmentItem
import pt.adcca.model.FeeSuspension
import pt.adcca.model.FeriasDesportivasEdition
import pt.adcca.model.FeriasDesportivasType
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.model.ParentCredit
import pt.adcca.model.enums.ParentRelation
import java.math.BigDecimal
import java.time.LocalDate

class FinancialRepositoriesIT : IntegrationTestBase() {

    @Autowired
    private lateinit var invoiceRepository: InvoiceRepository

    @Autowired
    private lateinit var invoiceLineItemRepository: InvoiceLineItemRepository

    @Autowired
    private lateinit var feeSuspensionRepository: FeeSuspensionRepository

    @Autowired
    private lateinit var parentCreditRepository: ParentCreditRepository

    @Autowired
    private lateinit var feriasDesportivasEditionRepository: FeriasDesportivasEditionRepository

    @Autowired
    private lateinit var coloniaEditionRepository: ColoniaEditionRepository

    @Autowired
    private lateinit var coloniaEnrollmentRepository: ColoniaEnrollmentRepository

    @Autowired
    private lateinit var equipmentItemRepository: EquipmentItemRepository

    @Autowired
    private lateinit var emailTemplateRepository: EmailTemplateRepository

    @Autowired
    private lateinit var parentRepository: ParentRepository

    private fun createAndSaveParent(email: String = "test-${System.nanoTime()}@example.com"): Parent {
        val parent = Parent(
            name = "Test Parent",
            email = email,
            phone = "912345678",
            relation = ParentRelation.MAE,
            whatsAppConsent = true,
        )
        return parentRepository.saveAndFlush(parent)
    }

    @Test
    fun `invoice save and find by parent and month`() {
        val parent = createAndSaveParent()
        val invoice = Invoice(
            parent = parent,
            referenceMonth = "2026-10",
            grossAmount = BigDecimal("50.00"),
            creditApplied = BigDecimal("5.00"),
            netAmount = BigDecimal("45.00"),
            status = InvoiceStatus.DRAFT,
        )
        invoiceRepository.saveAndFlush(invoice)

        val found = invoiceRepository.findByParentIdAndReferenceMonth(parent.id!!, "2026-10")

        assertNotNull(found)
        assertEquals(BigDecimal("45.00"), found!!.netAmount)
        assertEquals(InvoiceStatus.DRAFT, found.status)
    }

    @Test
    fun `invoice unique constraint on parent and month`() {
        val parent = createAndSaveParent()
        val invoice1 = Invoice(
            parent = parent,
            referenceMonth = "2026-11",
            grossAmount = BigDecimal("30.00"),
            netAmount = BigDecimal("30.00"),
        )
        invoiceRepository.saveAndFlush(invoice1)

        val invoice2 = Invoice(
            parent = parent,
            referenceMonth = "2026-11",
            grossAmount = BigDecimal("40.00"),
            netAmount = BigDecimal("40.00"),
        )

        org.junit.jupiter.api.Assertions.assertThrows(
            org.springframework.dao.DataIntegrityViolationException::class.java,
        ) {
            invoiceRepository.saveAndFlush(invoice2)
        }
    }

    @Test
    fun `invoice line items saved with invoice`() {
        val parent = createAndSaveParent()
        val invoice = Invoice(
            parent = parent,
            referenceMonth = "2026-12",
            grossAmount = BigDecimal("60.00"),
            netAmount = BigDecimal("60.00"),
        )
        invoice.lineItems.add(
            InvoiceLineItem(
                invoice = invoice,
                description = "Futsal - Petizes",
                amount = BigDecimal("30.00"),
                type = LineItemType.MONTHLY_FEE,
            ),
        )
        invoice.lineItems.add(
            InvoiceLineItem(
                invoice = invoice,
                description = "Seguro",
                amount = BigDecimal("30.00"),
                type = LineItemType.INSURANCE,
            ),
        )
        invoiceRepository.saveAndFlush(invoice)

        val items = invoiceLineItemRepository.findByInvoiceId(invoice.id!!)
        assertEquals(2, items.size)
    }

    @Test
    fun `find invoices by status`() {
        val parent = createAndSaveParent()
        val sent = Invoice(
            parent = parent,
            referenceMonth = "2027-01",
            grossAmount = BigDecimal("20.00"),
            netAmount = BigDecimal("20.00"),
            status = InvoiceStatus.SENT,
        )
        invoiceRepository.saveAndFlush(sent)

        val results = invoiceRepository.findByStatus(InvoiceStatus.SENT)
        assertTrue(results.any { it.id == sent.id })
    }

    @Test
    fun `fee suspension save and query active`() {
        val parent = createAndSaveParent()
        val suspension = FeeSuspension(
            parent = parent,
            startDate = LocalDate.of(2026, 10, 1),
            endDate = null,
            reason = "Dificuldades financeiras",
        )
        feeSuspensionRepository.saveAndFlush(suspension)

        val active = feeSuspensionRepository.findActiveByParentId(parent.id!!, LocalDate.of(2026, 11, 15))
        assertEquals(1, active.size)

        val notActive = feeSuspensionRepository.findActiveByParentId(parent.id!!, LocalDate.of(2026, 9, 15))
        assertEquals(0, notActive.size)
    }

    @Test
    fun `fee suspension with end date`() {
        val parent = createAndSaveParent()
        val suspension = FeeSuspension(
            parent = parent,
            startDate = LocalDate.of(2026, 10, 1),
            endDate = LocalDate.of(2026, 12, 31),
            reason = "Temporário",
        )
        feeSuspensionRepository.saveAndFlush(suspension)

        val duringActive = feeSuspensionRepository.findActiveByParentId(parent.id!!, LocalDate.of(2026, 11, 15))
        assertEquals(1, duringActive.size)

        val afterEnd = feeSuspensionRepository.findActiveByParentId(parent.id!!, LocalDate.of(2027, 1, 1))
        assertEquals(0, afterEnd.size)
    }

    @Test
    fun `parent credit save and get balance`() {
        val parent = createAndSaveParent()
        val credit1 = ParentCredit(
            parent = parent,
            amount = BigDecimal("20.00"),
            remaining = BigDecimal("15.00"),
            reason = "Pagou a mais",
        )
        val credit2 = ParentCredit(
            parent = parent,
            amount = BigDecimal("10.00"),
            remaining = BigDecimal("10.00"),
            reason = "Reembolso",
        )
        parentCreditRepository.saveAndFlush(credit1)
        parentCreditRepository.saveAndFlush(credit2)

        val balance = parentCreditRepository.getAvailableBalance(parent.id!!)
        assertEquals(0, BigDecimal("25.00").compareTo(balance))
    }

    @Test
    fun `ferias desportivas edition find open`() {
        val edition = FeriasDesportivasEdition(
            name = "Férias Verão 2026",
            type = FeriasDesportivasType.SUMMER,
            startDate = LocalDate.of(2026, 7, 1),
            endDate = LocalDate.of(2026, 7, 15),
            season = "2025/2026",
            isOpen = true,
        )
        feriasDesportivasEditionRepository.saveAndFlush(edition)

        val open = feriasDesportivasEditionRepository.findByIsOpenTrue()
        assertTrue(open.any { it.id == edition.id })
    }

    @Test
    fun `colonia edition and enrollment with capacity count`() {
        val parent = createAndSaveParent()
        val edition = ColoniaEdition(
            name = "Colónias 2026",
            startDate = LocalDate.of(2026, 7, 20),
            endDate = LocalDate.of(2026, 7, 24),
            season = "2026/2027",
            price = BigDecimal("130.00"),
            maxCapacity = 45,
            isOpen = true,
        )
        coloniaEditionRepository.saveAndFlush(edition)

        val enrollment = ColoniaEnrollment(
            edition = edition,
            parent = parent,
            childName = "João",
            childBirthDate = LocalDate.of(2016, 3, 15),
            schoolYear = "ANO_4",
            amount = BigDecimal("130.00"),
            billingMonth = "2026-07",
            status = ColoniaEnrollmentStatus.PENDING,
        )
        coloniaEnrollmentRepository.saveAndFlush(enrollment)

        val count = coloniaEnrollmentRepository.countByEditionId(edition.id!!)
        assertEquals(1L, count)
    }

    @Test
    fun `equipment item find all ordered`() {
        val item = EquipmentItem(
            name = "Camisola Futsal",
            category = "Kit",
            sport = "Futsal",
            level = "PETIZES",
            price = BigDecimal("25.00"),
            isKitItem = true,
            kitGroup = "Futsal PETIZES",
            sortOrder = 1,
        )
        equipmentItemRepository.saveAndFlush(item)

        val items = equipmentItemRepository.findAllByOrderBySortOrderAsc()
        assertTrue(items.any { it.name == "Camisola Futsal" })
    }

    @Test
    fun `email template seeded and queryable`() {
        val payment = emailTemplateRepository.findByTemplateKey("PAYMENT_NOTIFICATION")
        assertNotNull(payment)
        assertTrue(payment!!.bodyHtml.contains("{{parent_name}}"))

        val receipt = emailTemplateRepository.findByTemplateKey("PAYMENT_RECEIPT")
        assertNotNull(receipt)

        val enrollment = emailTemplateRepository.findByTemplateKey("ENROLLMENT_CONFIRMATION")
        assertNotNull(enrollment)
        assertTrue(enrollment!!.bodyHtml.contains("{{athlete_name}}"))
        assertTrue(enrollment.bodyHtml.contains("{{activities_list}}"))

        val colonia = emailTemplateRepository.findByTemplateKey("COLONIA_ENROLLMENT_CONFIRMATION")
        assertNotNull(colonia)
        assertTrue(colonia!!.bodyHtml.contains("{{child_name}}"))
        assertTrue(colonia.bodyHtml.contains("{{edition_name}}"))

        val ferias = emailTemplateRepository.findByTemplateKey("FERIAS_ENROLLMENT_CONFIRMATION")
        assertNotNull(ferias)
        assertTrue(ferias!!.bodyHtml.contains("{{tiers_list}}"))

        val equipment = emailTemplateRepository.findByTemplateKey("EQUIPMENT_ORDER_CONFIRMATION")
        assertNotNull(equipment)
        assertTrue(equipment!!.bodyHtml.contains("{{items_list}}"))
    }

    @Test
    fun `find invoice returns null for non-existent parent month`() {
        val result = invoiceRepository.findByParentIdAndReferenceMonth(
            java.util.UUID.randomUUID(),
            "2099-01",
        )
        assertNull(result)
    }
}
