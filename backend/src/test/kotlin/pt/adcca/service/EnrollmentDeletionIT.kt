package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.delete
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.FeeSuspension
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.FeeSuspensionRepository
import pt.adcca.repository.InvoiceLineItemRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentRepository

/** Deleting an enrollment submission that has already been billed: refused when paid, otherwise settled. */
class EnrollmentDeletionIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var enrollmentRepository: EnrollmentRepository
    @Autowired private lateinit var invoiceRepository: InvoiceRepository
    @Autowired private lateinit var lineItemRepository: InvoiceLineItemRepository
    @Autowired private lateinit var feeSuspensionRepository: FeeSuspensionRepository

    private class Fixture(val submission: EnrollmentSubmission, val enrollment: Enrollment, val parent: Parent)

    private fun fixture(): Fixture {
        val parent = parentRepository.saveAndFlush(
            Parent(name = "P", email = "del-${System.nanoTime()}@test.com", relation = ParentRelation.PAI),
        )
        val athlete = athleteRepository.saveAndFlush(
            Athlete(name = "Billed", birthDate = LocalDate.of(2015, 1, 1), gender = Gender.M, parent = parent),
        )
        val activity = activityRepository.saveAndFlush(
            Activity(
                sport = "Futsal",
                level = "B${System.nanoTime()}",
                season = "2026/2027",
                price = BigDecimal("30.00"),
                location = "Pavilhão",
            ),
        )
        val submission = submissionRepository.saveAndFlush(
            EnrollmentSubmission(athlete = athlete, parent = parent, season = "2026/2027", consentCancel = true, consentData = true),
        )
        val enrollment = enrollmentRepository.saveAndFlush(
            Enrollment(submission = submission, athlete = athlete, activity = activity, status = EnrollmentStatus.ACTIVE),
        )
        return Fixture(submission, enrollment, parent)
    }

    private fun invoice(f: Fixture, status: InvoiceStatus, month: String, otherLine: Boolean = false): Invoice {
        val gross = if (otherLine) BigDecimal("40.00") else BigDecimal("30.00")
        val invoice = Invoice(
            parent = f.parent,
            referenceMonth = month,
            grossAmount = gross,
            netAmount = gross,
            status = status,
        )
        invoice.lineItems.add(
            InvoiceLineItem(
                invoice = invoice,
                enrollment = f.enrollment,
                description = "Futsal",
                amount = BigDecimal("30.00"),
                type = LineItemType.MONTHLY_FEE,
            ),
        )
        if (otherLine) {
            invoice.lineItems.add(
                InvoiceLineItem(
                    invoice = invoice,
                    description = "Seguro",
                    amount = BigDecimal("10.00"),
                    type = LineItemType.INSURANCE,
                ),
            )
        }
        return invoiceRepository.saveAndFlush(invoice)
    }

    private fun deleteSubmission(f: Fixture) = mockMvc.delete("/api/v1/admin/enrollments/${f.submission.id}")

    @Test
    fun `refuses to delete an enrollment billed on a paid invoice`() {
        val f = fixture()
        invoice(f, InvoiceStatus.PAID, "2026-10")

        deleteSubmission(f).andExpect {
            status { isConflict() }
            jsonPath("$.detail") { value("Já paga — cancele a inscrição em vez de a eliminar") }
        }

        assertTrue(submissionRepository.findById(f.submission.id!!).isPresent)
        assertEquals(1, lineItemRepository.findByEnrollmentId(f.enrollment.id!!).size)
    }

    @Test
    fun `removes its lines from an unpaid invoice that has other charges and keeps the invoice`() {
        val f = fixture()
        val invoice = invoice(f, InvoiceStatus.SENT, "2026-10", otherLine = true)

        deleteSubmission(f).andExpect { status { isOk() } }

        assertFalse(submissionRepository.findById(f.submission.id!!).isPresent)
        val reloaded = invoiceRepository.findById(invoice.id!!).orElseThrow()
        assertEquals(InvoiceStatus.SENT, reloaded.status)
        assertEquals(0, BigDecimal("10.00").compareTo(reloaded.netAmount))
        assertEquals(1, lineItemRepository.findByInvoiceId(invoice.id!!).size)
    }

    @Test
    fun `cancels an unpaid invoice left with nothing to pay`() {
        val f = fixture()
        val invoice = invoice(f, InvoiceStatus.OVERDUE, "2026-10")

        deleteSubmission(f).andExpect { status { isOk() } }

        assertFalse(submissionRepository.findById(f.submission.id!!).isPresent)
        assertEquals(InvoiceStatus.CANCELLED, invoiceRepository.findById(invoice.id!!).orElseThrow().status)
        assertEquals(0, lineItemRepository.findByInvoiceId(invoice.id!!).size)
    }

    @Test
    fun `keeps the lines of a cancelled invoice for the record`() {
        val f = fixture()
        val invoice = invoice(f, InvoiceStatus.CANCELLED, "2026-09")

        deleteSubmission(f).andExpect { status { isOk() } }

        val lines = lineItemRepository.findByInvoiceId(invoice.id!!)
        assertEquals(1, lines.size)
        assertEquals(null, lines.single().enrollment)
    }

    @Test
    fun `deletes the fee suspensions of the enrollment with it`() {
        val f = fixture()
        feeSuspensionRepository.saveAndFlush(
            FeeSuspension(enrollment = f.enrollment, startDate = LocalDate.of(2026, 10, 1), reason = "Lesão"),
        )

        deleteSubmission(f).andExpect { status { isOk() } }

        assertEquals(0, feeSuspensionRepository.findAll().size)
    }
}
