package pt.adcca.controller

import java.time.LocalDate
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Athlete
import pt.adcca.model.DuplicateMatchType
import pt.adcca.model.DuplicateReview
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.DuplicateReviewRepository
import pt.adcca.repository.ParentRepository

class AdminNotificationControllerIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var duplicateReviewRepository: DuplicateReviewRepository

    private fun athlete(name: String): Athlete {
        val parent = parentRepository.saveAndFlush(
            Parent(name = "P", email = "notif-${System.nanoTime()}@test.com", relation = ParentRelation.PAI),
        )
        return athleteRepository.saveAndFlush(
            Athlete(name = name, birthDate = LocalDate.of(2015, 1, 1), gender = Gender.M, parent = parent),
        )
    }

    private fun review(matchType: DuplicateMatchType): DuplicateReview {
        val a = athlete("Notif A${System.nanoTime()}")
        val b = athlete("Notif B${System.nanoTime()}")
        return duplicateReviewRepository.saveAndFlush(
            DuplicateReview(
                newAthleteId = a.id!!,
                matchedAthleteId = b.id!!,
                pairKey = DuplicateReview.pairKeyOf(a.id!!, b.id!!),
                matchType = matchType,
            ),
        )
    }

    @Test
    fun `lists strong-ID duplicates before near misses and counts them in the badge`() {
        duplicateReviewRepository.deleteAll()
        val nearMiss = review(DuplicateMatchType.NEAR_MISS)
        val confident = review(DuplicateMatchType.CONFIDENT)

        mockMvc.get("/api/v1/admin/notifications").andExpect {
            status { isOk() }
            jsonPath("$.badgeCount") { value(2) }
            jsonPath("$.duplicates.total") { value(2) }
            jsonPath("$.duplicates.items[0].id") { value(confident.id.toString()) }
            jsonPath("$.duplicates.items[0].matchType") { value("CONFIDENT") }
            jsonPath("$.duplicates.items[1].id") { value(nearMiss.id.toString()) }
        }
    }

    @Autowired private lateinit var seasonRepository: pt.adcca.repository.SeasonRepository
    @Autowired private lateinit var activityRepository: pt.adcca.repository.ActivityRepository
    @Autowired private lateinit var submissionRepository: pt.adcca.repository.EnrollmentSubmissionRepository
    @Autowired private lateinit var enrollmentRepository: pt.adcca.repository.EnrollmentRepository

    @Test
    fun `lists waitlisted enrollments of the active season with their place in the queue`() {
        seasonRepository.findAll().filter { it.isActive }.forEach { it.isActive = false; seasonRepository.saveAndFlush(it) }
        val season = seasonRepository.findByName("2026/2027")
            .orElseGet { seasonRepository.saveAndFlush(pt.adcca.model.Season(name = "2026/2027")) }
        season.isActive = true
        seasonRepository.saveAndFlush(season)
        val activity = activityRepository.saveAndFlush(
            pt.adcca.model.Activity(
                sport = "Futsal", level = "Lotado", season = "2026/2027",
                price = java.math.BigDecimal("30.00"), location = "Pav",
            ),
        )
        duplicateReviewRepository.deleteAll()
        listOf("First", "Second").forEach { name ->
            val a = athlete(name)
            val submission = submissionRepository.saveAndFlush(
                pt.adcca.model.EnrollmentSubmission(
                    athlete = a, parent = a.parent, season = "2026/2027", consentCancel = true, consentData = true,
                ),
            )
            enrollmentRepository.saveAndFlush(
                pt.adcca.model.Enrollment(
                    submission = submission, athlete = a, activity = activity,
                    status = pt.adcca.model.EnrollmentStatus.WAITLISTED,
                ),
            )
        }

        mockMvc.get("/api/v1/admin/notifications").andExpect {
            status { isOk() }
            jsonPath("$.waitlist.total") { value(2) }
            jsonPath("$.waitlist.items[0].athleteName") { value("First") }
            jsonPath("$.waitlist.items[0].position") { value(1) }
            jsonPath("$.waitlist.items[1].athleteName") { value("Second") }
            jsonPath("$.waitlist.items[1].position") { value(2) }
            jsonPath("$.waitlist.items[0].activity") { value("Futsal - Lotado") }
            jsonPath("$.badgeCount") { value(2) }
        }
    }

    @Autowired private lateinit var teamRepository: pt.adcca.repository.TeamRepository

    @Test
    fun `lists athletes whose activity has teams but who are in none, without counting them in the badge`() {
        activeSeason()
        val activity = activityRepository.saveAndFlush(
            pt.adcca.model.Activity(
                sport = "Futsal", level = "Por Distribuir", season = "2026/2027",
                price = java.math.BigDecimal("30.00"), location = "Pav",
            ),
        )
        teamRepository.saveAndFlush(pt.adcca.model.Team(name = "Equipa A", activity = activity))
        teamRepository.saveAndFlush(pt.adcca.model.Team(name = "Equipa B", activity = activity))
        val a = athlete("Sem Equipa")
        val submission = submissionRepository.saveAndFlush(
            pt.adcca.model.EnrollmentSubmission(
                athlete = a, parent = a.parent, season = "2026/2027", consentCancel = true, consentData = true,
            ),
        )
        val enrollment = enrollmentRepository.saveAndFlush(
            pt.adcca.model.Enrollment(submission = submission, athlete = a, activity = activity),
        )

        mockMvc.get("/api/v1/admin/notifications").andExpect {
            status { isOk() }
            jsonPath("$.unplaced.items[?(@.enrollmentId == '${enrollment.id}')].athleteName") { value("Sem Equipa") }
            jsonPath("$.unplaced.items[?(@.enrollmentId == '${enrollment.id}')].level") { value("Por Distribuir") }
        }
    }

    @Autowired private lateinit var invoiceRepository: pt.adcca.repository.InvoiceRepository
    @Autowired private lateinit var kitGroupRepository: pt.adcca.repository.EquipmentKitGroupRepository
    @Autowired private lateinit var itemRepository: pt.adcca.repository.EquipmentItemRepository

    private fun activeSeason() {
        seasonRepository.findAll().filter { it.isActive }.forEach { it.isActive = false; seasonRepository.saveAndFlush(it) }
        val season = seasonRepository.findByName("2026/2027")
            .orElseGet { seasonRepository.saveAndFlush(pt.adcca.model.Season(name = "2026/2027")) }
        season.isActive = true
        seasonRepository.saveAndFlush(season)
    }

    @Test
    fun `flags a cancelled enrollment that still carries issued charges until it is settled`() {
        activeSeason()
        duplicateReviewRepository.deleteAll()
        val a = athlete("Removida")
        val activity = activityRepository.saveAndFlush(
            pt.adcca.model.Activity(
                sport = "Futsal", level = "Removida", season = "2026/2027",
                price = java.math.BigDecimal("30.00"), location = "Pav",
            ),
        )
        val submission = submissionRepository.saveAndFlush(
            pt.adcca.model.EnrollmentSubmission(
                athlete = a, parent = a.parent, season = "2026/2027", consentCancel = true, consentData = true,
            ),
        )
        val enrollment = enrollmentRepository.saveAndFlush(
            pt.adcca.model.Enrollment(
                submission = submission, athlete = a, activity = activity,
                status = pt.adcca.model.EnrollmentStatus.CANCELLED,
            ).apply { cancelledAt = java.time.Instant.now() },
        )
        val invoice = pt.adcca.model.Invoice(
            parent = a.parent, referenceMonth = java.time.YearMonth.now().toString(),
            grossAmount = java.math.BigDecimal("30.00"), netAmount = java.math.BigDecimal("30.00"),
            status = pt.adcca.model.InvoiceStatus.SENT,
        )
        invoice.lineItems.add(
            pt.adcca.model.InvoiceLineItem(
                invoice = invoice, enrollment = enrollment, description = "Futsal",
                amount = java.math.BigDecimal("30.00"), type = pt.adcca.model.LineItemType.MONTHLY_FEE,
            ),
        )
        invoiceRepository.saveAndFlush(invoice)

        mockMvc.get("/api/v1/admin/notifications").andExpect {
            jsonPath("$.cancelledToSettle.total") { value(1) }
            jsonPath("$.cancelledToSettle.items[0].enrollmentId") { value(enrollment.id.toString()) }
            jsonPath("$.cancelledToSettle.items[0].athleteName") { value("Removida") }
            jsonPath("$.cancelledToSettle.items[0].activity") { value("Futsal - Removida") }
            jsonPath("$.cancelledToSettle.items[0].invoiceCount") { value(1) }
            jsonPath("$.badgeCount") { value(1) }
        }

        mockMvc.put("/api/v1/admin/enrollments/${enrollment.id}/invoice-adjustments") {
            contentType = org.springframework.http.MediaType.APPLICATION_JSON
            content = """{"adjustments":[{"invoiceId":"${invoice.id}","action":"KEEP"}]}"""
        }.andExpect { status { isOk() } }

        mockMvc.get("/api/v1/admin/notifications").andExpect {
            jsonPath("$.cancelledToSettle.total") { value(0) }
            jsonPath("$.badgeCount") { value(0) }
        }
    }

    @Test
    fun `lists what to settle for a cancelled enrollment, with the actions allowed`() {
        activeSeason()
        val a = athlete("Listada")
        val activity = activityRepository.saveAndFlush(
            pt.adcca.model.Activity(
                sport = "Futsal", level = "Listada", season = "2026/2027",
                price = java.math.BigDecimal("30.00"), location = "Pav",
            ),
        )
        val submission = submissionRepository.saveAndFlush(
            pt.adcca.model.EnrollmentSubmission(
                athlete = a, parent = a.parent, season = "2026/2027", consentCancel = true, consentData = true,
            ),
        )
        val enrollment = enrollmentRepository.saveAndFlush(
            pt.adcca.model.Enrollment(
                submission = submission, athlete = a, activity = activity,
                status = pt.adcca.model.EnrollmentStatus.CANCELLED,
            ).apply { cancelledAt = java.time.Instant.now() },
        )
        val invoice = pt.adcca.model.Invoice(
            parent = a.parent, referenceMonth = java.time.YearMonth.now().toString(),
            grossAmount = java.math.BigDecimal("30.00"), netAmount = java.math.BigDecimal("30.00"),
            status = pt.adcca.model.InvoiceStatus.PAID,
        )
        invoice.lineItems.add(
            pt.adcca.model.InvoiceLineItem(
                invoice = invoice, enrollment = enrollment, description = "Futsal",
                amount = java.math.BigDecimal("30.00"), type = pt.adcca.model.LineItemType.MONTHLY_FEE,
            ),
        )
        invoiceRepository.saveAndFlush(invoice)

        mockMvc.get("/api/v1/admin/enrollments/${enrollment.id}/invoice-adjustments").andExpect {
            status { isOk() }
            jsonPath("$[0].invoiceId") { value(invoice.id.toString()) }
            jsonPath("$[0].status") { value("PAID") }
            jsonPath("$[0].enrollmentAmount") { value(30.0) }
            jsonPath("$[0].allowedActions[0]") { value("KEEP") }
            jsonPath("$[0].allowedActions[1]") { value("CREDIT") }
        }
    }

    @Test
    fun `lists athletes a parent archived, recent ones only, without counting them in the badge`() {
        duplicateReviewRepository.deleteAll()
        val recent = athlete("Arquivada").apply {
            deletedAt = java.time.Instant.now().minus(java.time.Duration.ofDays(3))
            archivedReason = pt.adcca.model.ArchivedReason.PARENT_REMOVED_ACTIVITIES
        }.let { athleteRepository.saveAndFlush(it) }
        athlete("Antiga").apply {
            deletedAt = java.time.Instant.now().minus(java.time.Duration.ofDays(30))
            archivedReason = pt.adcca.model.ArchivedReason.PARENT_REMOVED_ACTIVITIES
        }.let { athleteRepository.saveAndFlush(it) }
        athlete("PeloAdmin").apply { deletedAt = java.time.Instant.now() }.let { athleteRepository.saveAndFlush(it) }

        mockMvc.get("/api/v1/admin/notifications").andExpect {
            jsonPath("$.parentArchived.total") { value(1) }
            jsonPath("$.parentArchived.items[0].athleteId") { value(recent.id.toString()) }
            jsonPath("$.badgeCount") { value(0) }
        }
    }

    @Test
    fun `flags a kit priced above the sum of its items`() {
        duplicateReviewRepository.deleteAll()
        val item = itemRepository.saveAndFlush(
            pt.adcca.model.EquipmentItem(name = "Camisola", category = "Kit", price = java.math.BigDecimal("25.00")),
        )
        kitGroupRepository.saveAndFlush(
            pt.adcca.model.EquipmentKitGroup("Cara ${System.nanoTime()}", java.math.BigDecimal("30.00"), mutableSetOf(item)),
        )
        kitGroupRepository.saveAndFlush(
            pt.adcca.model.EquipmentKitGroup("Barata ${System.nanoTime()}", java.math.BigDecimal("20.00"), mutableSetOf(item)),
        )

        mockMvc.get("/api/v1/admin/notifications").andExpect {
            jsonPath("$.kitsAbovePrice.total") { value(1) }
            jsonPath("$.kitsAbovePrice.items[0].price") { value(30.0) }
            jsonPath("$.kitsAbovePrice.items[0].itemsTotal") { value(25.0) }
            jsonPath("$.badgeCount") { value(1) }
        }
    }
}
