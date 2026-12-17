package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import java.math.BigDecimal
import java.net.URI
import java.time.LocalDate
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.context.bean.override.mockito.MockitoBean
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import pt.adcca.IntegrationTestBase
import pt.adcca.model.FinancialCategory
import pt.adcca.model.FinancialEntry
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.Parent
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.FinancialCategoryType
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.DocumentRepository
import pt.adcca.repository.FinancialCategoryRepository
import pt.adcca.repository.FinancialEntryRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.service.PaymentAttachmentService
import pt.adcca.service.FileSamples
import pt.adcca.service.StorageService

/** The invoice files an admin attaches to a financial entry or to a parent invoice. */
class PaymentAttachmentIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc
    @Autowired private lateinit var objectMapper: ObjectMapper
    @Autowired private lateinit var documentRepository: DocumentRepository
    @Autowired private lateinit var categoryRepository: FinancialCategoryRepository
    @Autowired private lateinit var entryRepository: FinancialEntryRepository
    @Autowired private lateinit var invoiceRepository: InvoiceRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @MockitoBean private lateinit var storageService: StorageService

    private lateinit var category: FinancialCategory

    @BeforeEach
    fun setUp() {
        whenever(storageService.generatePresignedUploadUrl(any(), any(), any(), any()))
            .thenReturn(URI("https://s3.example.com/upload").toURL())
        whenever(storageService.generatePresignedDownloadUrl(any(), any()))
            .thenReturn(URI("https://s3.example.com/download").toURL())
        whenever(storageService.readStart(any(), any())).thenAnswer { FileSamples.headOf(it.getArgument(0)) }
        category = categoryRepository.save(
            FinancialCategory(name = "Fatura ${System.nanoTime()}", type = FinancialCategoryType.COST),
        )
    }

    @Test
    fun `an entry can hold a file and lists it`() {
        val entry = entry()

        val documentId = attach("financial/entries", entry.id!!)

        mockMvc.get("/api/v1/admin/financial/entries/${entry.id}/attachments").andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].id") { value(documentId) }
            jsonPath("$[0].fileName") { value("fatura.pdf") }
            jsonPath("$[0].downloadUrl") { value("https://s3.example.com/download") }
        }
        mockMvc.get("/api/v1/admin/financial/entries/${entry.id}").andExpect {
            jsonPath("$.attachmentCount") { value(1) }
        }
    }

    @Test
    fun `a file that was never confirmed is not listed or counted`() {
        val entry = entry()
        upload("financial/entries", entry.id!!)

        mockMvc.get("/api/v1/admin/financial/entries/${entry.id}/attachments").andExpect {
            jsonPath("$.length()") { value(0) }
        }
        mockMvc.get("/api/v1/admin/financial/entries/${entry.id}").andExpect {
            jsonPath("$.attachmentCount") { value(0) }
        }
    }

    @Test
    fun `a sixth file is refused`() {
        val entry = entry()
        repeat(PaymentAttachmentService.MAX_PER_OWNER) { attach("financial/entries", entry.id!!) }

        mockMvc.post("/api/v1/admin/financial/entries/${entry.id}/attachments/upload-url") {
            contentType = MediaType.APPLICATION_JSON
            content = uploadBody()
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `unconfirmed uploads count toward the limit while their link is valid`() {
        val entry = entry()
        repeat(PaymentAttachmentService.MAX_PER_OWNER) { upload("financial/entries", entry.id!!) }

        mockMvc.post("/api/v1/admin/financial/entries/${entry.id}/attachments/upload-url") {
            contentType = MediaType.APPLICATION_JSON
            content = uploadBody()
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `an unknown owner is not found`() {
        mockMvc.post("/api/v1/admin/financial/entries/${UUID.randomUUID()}/attachments/upload-url") {
            contentType = MediaType.APPLICATION_JSON
            content = uploadBody()
        }.andExpect { status { isNotFound() } }
        mockMvc.get("/api/v1/admin/invoices/${UUID.randomUUID()}/attachments").andExpect { status { isNotFound() } }
    }

    @Test
    fun `only the invoice file types and sizes are accepted`() {
        val entry = entry()

        mockMvc.post("/api/v1/admin/financial/entries/${entry.id}/attachments/upload-url") {
            contentType = MediaType.APPLICATION_JSON
            content = uploadBody(contentType = "application/zip")
        }.andExpect { status { isBadRequest() } }
        mockMvc.post("/api/v1/admin/financial/entries/${entry.id}/attachments/upload-url") {
            contentType = MediaType.APPLICATION_JSON
            content = uploadBody(size = 11L * 1024 * 1024)
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a file of another owner can be neither confirmed nor deleted through this one`() {
        val entry = entry()
        val other = entry()
        val documentId = upload("financial/entries", other.id!!)

        mockMvc.post("/api/v1/admin/financial/entries/${entry.id}/attachments/$documentId/confirm")
            .andExpect { status { isNotFound() } }
        mockMvc.delete("/api/v1/admin/financial/entries/${entry.id}/attachments/$documentId")
            .andExpect { status { isNotFound() } }
        assertTrue(documentRepository.existsById(UUID.fromString(documentId)))
    }

    @Test
    fun `deleting a file removes it from storage`() {
        val entry = entry()
        val documentId = UUID.fromString(attach("financial/entries", entry.id!!))
        val key = documentRepository.findById(documentId).get().s3Key

        mockMvc.delete("/api/v1/admin/financial/entries/${entry.id}/attachments/$documentId")
            .andExpect { status { isNoContent() } }

        assertFalse(documentRepository.existsById(documentId))
        verify(storageService).deleteObject(key)
    }

    @Test
    fun `deleting an entry deletes its files`() {
        val entry = entry()
        val documentId = UUID.fromString(attach("financial/entries", entry.id!!))
        val key = documentRepository.findById(documentId).get().s3Key

        mockMvc.delete("/api/v1/admin/financial/entries/${entry.id}").andExpect { status { isNoContent() } }

        assertFalse(documentRepository.existsById(documentId))
        verify(storageService).deleteObject(key)
    }

    @Test
    fun `deleting a series keeps the future copies that hold a file`() {
        val template = entryRepository.save(
            FinancialEntry(
                category = category,
                description = "Renda",
                amount = BigDecimal("100.00"),
                date = LocalDate.now().minusMonths(1),
                isRecurring = true,
            ),
        )
        val withFile = copyOf(template, LocalDate.now().plusMonths(1))
        val withoutFile = copyOf(template, LocalDate.now().plusMonths(2))
        attach("financial/entries", withFile.id!!)

        mockMvc.delete("/api/v1/admin/financial/entries/${template.id}").andExpect { status { isNoContent() } }

        assertTrue(entryRepository.existsById(withFile.id!!))
        assertFalse(entryRepository.existsById(withoutFile.id!!))
        assertEquals(null, entryRepository.findById(withFile.id!!).get().parentEntry)
    }

    @Test
    fun `entries can be filtered to those without a file`() {
        val with = entry()
        val without = entry()
        attach("financial/entries", with.id!!)

        mockMvc.get("/api/v1/admin/financial/entries?withoutAttachment=true").andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].id") { value(without.id.toString()) }
            jsonPath("$[0].attachmentCount") { value(0) }
        }
        mockMvc.get("/api/v1/admin/financial/entries").andExpect {
            jsonPath("$.length()") { value(2) }
        }
    }

    @Test
    fun `a cancelled invoice can hold a file and reports it`() {
        val invoice = invoice(InvoiceStatus.CANCELLED)

        attach("invoices", invoice.id!!)

        mockMvc.get("/api/v1/admin/invoices/${invoice.id}").andExpect {
            jsonPath("$.attachmentCount") { value(1) }
        }
        mockMvc.get("/api/v1/admin/invoices?parentId=${invoice.parent.id}").andExpect {
            jsonPath("$[0].attachmentCount") { value(1) }
        }
    }

    @Test
    fun `the generic document endpoints refuse these owners`() {
        val entry = entry()
        mockMvc.post("/api/v1/admin/documents/upload-url") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(
                mapOf(
                    "entityType" to EntityType.FINANCIAL_ENTRY.name,
                    "entityId" to entry.id.toString(),
                    "docType" to DocumentType.INVOICE_DOCUMENT.name,
                    "fileName" to "fatura.pdf",
                    "contentType" to "application/pdf",
                    "fileSize" to 1024,
                ),
            )
        }.andExpect { status { isBadRequest() } }

        val documentId = attach("financial/entries", entry.id!!)
        mockMvc.delete("/api/v1/admin/documents/$documentId").andExpect { status { isBadRequest() } }
        assertTrue(documentRepository.existsById(UUID.fromString(documentId)))
    }

    private fun entry() = entryRepository.save(
        FinancialEntry(category = category, description = "Teste", amount = BigDecimal("10.00"), date = LocalDate.now()),
    )

    private fun copyOf(template: FinancialEntry, date: LocalDate) = entryRepository.save(
        FinancialEntry(
            category = category,
            description = template.description,
            amount = template.amount,
            date = date,
            parentEntry = template,
        ),
    )

    private fun invoice(status: InvoiceStatus): Invoice {
        val parent = parentRepository.save(
            Parent(name = "Pai", email = "pai-${System.nanoTime()}@test.com", relation = ParentRelation.PAI),
        )
        return invoiceRepository.save(
            Invoice(
                parent = parent,
                referenceMonth = "2026-10",
                grossAmount = BigDecimal("30.00"),
                netAmount = BigDecimal("30.00"),
                status = status,
            ),
        )
    }

    private fun uploadBody(contentType: String = "application/pdf", size: Long = 2048) =
        objectMapper.writeValueAsString(
            mapOf("fileName" to "fatura.pdf", "contentType" to contentType, "fileSize" to size),
        )

    /** Requests the upload link and returns the new document's id, without confirming it. */
    private fun upload(path: String, ownerId: UUID): String {
        val result = mockMvc.post("/api/v1/admin/$path/$ownerId/attachments/upload-url") {
            contentType = MediaType.APPLICATION_JSON
            content = uploadBody()
        }.andExpect { status { isOk() } }.andReturn()
        return objectMapper.readTree(result.response.contentAsString)["documentId"].asText()
    }

    private fun attach(path: String, ownerId: UUID): String {
        val documentId = upload(path, ownerId)
        mockMvc.post("/api/v1/admin/$path/$ownerId/attachments/$documentId/confirm").andExpect { status { isOk() } }
        return documentId
    }
}
