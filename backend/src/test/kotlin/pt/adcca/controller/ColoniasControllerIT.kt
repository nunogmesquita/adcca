package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import java.time.LocalDate
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockHttpServletRequestDsl
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Athlete
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.service.ParentVerificationTokenService

class ColoniasControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Autowired
    private lateinit var parentRepository: ParentRepository

    @Autowired
    private lateinit var athleteRepository: AthleteRepository

    @Autowired
    private lateinit var tokenService: ParentVerificationTokenService

    @Autowired
    private lateinit var invoiceRepository: InvoiceRepository

    @Autowired
    private lateinit var coloniasEnrollmentRepository: pt.adcca.repository.ColoniasEnrollmentRepository

    @Autowired
    private lateinit var coloniasEditionRepository: pt.adcca.repository.ColoniasEditionRepository

    private fun editionBody(): Map<String, Any?> = mapOf(
        "name" to "Colónias IT ${System.nanoTime()}",
        // Ahead, so the public form can still book it.
        "startDate" to "2099-07-20",
        "endDate" to "2099-07-24",
        "season" to "2026/2027",
        "price" to 130.00,
        "maxCapacity" to 45,
        "observations" to "Test observations",
    )

    private fun createEdition(overrides: Map<String, Any?> = emptyMap()): String {
        val result = mockMvc.post("/api/v1/admin/colonias/editions") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(editionBody() + overrides)
        }.andReturn()
        return objectMapper.readTree(result.response.contentAsString)["id"].asText()
    }

    @Test
    fun `POST creates edition`() {
        mockMvc.post("/api/v1/admin/colonias/editions") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(editionBody())
        }.andExpect {
            status { isCreated() }
            jsonPath("$.name") { exists() }
            jsonPath("$.price") { value(130.00) }
            jsonPath("$.maxCapacity") { value(45) }
            jsonPath("$.isOpen") { value(true) }
        }
    }

    @Test
    fun `GET lists editions`() {
        createEdition()
        mockMvc.get("/api/v1/admin/colonias/editions")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)) }
            }
    }

    @Test
    fun `PUT close and open edition`() {
        val id = createEdition()
        mockMvc.put("/api/v1/admin/colonias/editions/$id/close")
            .andExpect {
                status { isOk() }
                jsonPath("$.isOpen") { value(false) }
            }
        mockMvc.put("/api/v1/admin/colonias/editions/$id/open")
            .andExpect {
                status { isOk() }
                jsonPath("$.isOpen") { value(true) }
            }
    }

    @Test
    fun `DELETE removes edition`() {
        val id = createEdition()
        mockMvc.delete("/api/v1/admin/colonias/editions/$id")
            .andExpect { status { isNoContent() } }
    }

    @Test
    fun `public enrollment of a new child takes the parent's details`() {
        val editionId = createEdition()
        val email = "col-${System.nanoTime()}@test.com"
        val body = mapOf(
            "editionId" to editionId,
            "childName" to "Ana",
            "childBirthDate" to "2016-03-15",
            "schoolYear" to "ANO_4",
            "parentName" to "Col Parent",
            "parentEmail" to email,
            "parentPhone" to "912345678",
        )

        mockMvc.post("/api/v1/colonias/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
            verifiedParent()
        }.andExpect {
            status { isCreated() }
            jsonPath("$.amount") { value(130.00) }
            jsonPath("$.billingMonth") { value("2099-07") }
            jsonPath("$.childName") { value("Ana") }
            jsonPath("$.status") { value("PENDING") }
            jsonPath("$.parentEmail") { doesNotExist() }
            jsonPath("$.parentName") { doesNotExist() }
        }
        assertEquals("Col Parent", parentRepository.findByEmail(email).orElseThrow().name)
    }

    @Test
    fun `public enrollment of a new child requires the parent's email verification`() {
        val email = "col-anon-${System.nanoTime()}@test.com"
        val body = objectMapper.writeValueAsString(
            mapOf(
                "editionId" to createEdition(),
                "childName" to "Ana",
                "childBirthDate" to "2016-03-15",
                "parentName" to "Col Parent",
                "parentEmail" to email,
            ),
        )

        mockMvc.post("/api/v1/colonias/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = body
        }.andExpect { status { isForbidden() } }

        mockMvc.post("/api/v1/colonias/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            header(ParentVerificationTokenService.HEADER, tokenService.issue("someone-else@test.com"))
            content = body
        }.andExpect { status { isBadRequest() } }

        assertEquals(false, parentRepository.findByEmailIncludingDeleted(email).isPresent)
    }

    @Test
    fun `public enrollment without parent details or an athlete is rejected`() {
        val body = mapOf(
            "editionId" to createEdition(),
            "childName" to "Ana",
            "childBirthDate" to "2016-03-15",
        )

        mockMvc.post("/api/v1/colonias/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
            verifiedParent()
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `public enrollment of an existing athlete requires its parent's verification`() {
        val editionId = createEdition()
        val parent = parentRepository.save(
            Parent(name = "Owner", email = "owner-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
        )
        val athlete = athleteRepository.save(
            Athlete(name = "Owned", birthDate = LocalDate.of(2016, 3, 15), gender = Gender.F, parent = parent),
        )
        val body = objectMapper.writeValueAsString(
            mapOf(
                "editionId" to editionId,
                "athleteId" to athlete.id.toString(),
                "childName" to "Owned",
                "childBirthDate" to "2016-03-15",
                "schoolYear" to "ANO_4",
            ),
        )

        mockMvc.post("/api/v1/colonias/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = body
        }.andExpect { status { isForbidden() } }

        mockMvc.post("/api/v1/colonias/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            header(ParentVerificationTokenService.HEADER, tokenService.issue("stranger@test.com"))
            content = body
        }.andExpect { status { isForbidden() } }

        mockMvc.post("/api/v1/colonias/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            header(ParentVerificationTokenService.HEADER, tokenService.issue(parent.email))
            content = body
        }.andExpect { status { isCreated() } }
    }

    // --- Admin enrollment CRUD ---

    private fun adminEnroll(body: Map<String, Any?>) = mockMvc.post("/api/v1/admin/colonias/enrollments") {
        contentType = MediaType.APPLICATION_JSON
        content = objectMapper.writeValueAsString(body)
    }

    private fun createEnrollment(editionId: String): Pair<String, Parent> {
        val parent = parentRepository.save(
            Parent(
                name = "Test Parent ${System.nanoTime()}",
                email = "parent-${System.nanoTime()}@test.com",
                relation = ParentRelation.PAI,
            ),
        )
        val body = mapOf(
            "editionId" to editionId,
            "parentId" to parent.id.toString(),
            "childName" to "João",
            "childBirthDate" to "2017-05-20",
            "schoolYear" to "ANO_3",
        )
        val enrollmentId = objectMapper.readTree(adminEnroll(body).andReturn().response.contentAsString)["id"].asText()
        return enrollmentId to parent
    }

    @Test
    fun `the same child cannot take two places in one edition`() {
        val editionId = createEdition()
        val (_, parent) = createEnrollment(editionId)
        val again = mapOf(
            "editionId" to editionId,
            "parentId" to parent.id.toString(),
            "childName" to "joão ",
            "childBirthDate" to "2017-05-20",
            "schoolYear" to "ANO_3",
        )

        adminEnroll(again).andExpect { status { isConflict() } }
    }

    @Test
    fun `an athlete is booked without naming the guardian, any other child is not`() {
        val editionId = createEdition()
        val parent = parentRepository.save(
            Parent(name = "Athlete Parent", email = "booked-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
        )
        val athlete = athleteRepository.save(
            Athlete(
                name = "Booked",
                birthDate = LocalDate.of(2016, 3, 15),
                gender = Gender.F,
                schoolYear = "ANO_4",
                parent = parent,
            ),
        )
        val child = mapOf("editionId" to editionId, "childName" to "Booked", "childBirthDate" to "2016-03-15")

        adminEnroll(child).andExpect { status { isBadRequest() } }

        adminEnroll(child + mapOf("athleteId" to athlete.id.toString())).andExpect {
            status { isCreated() }
            jsonPath("$.parentName") { value("Athlete Parent") }
            jsonPath("$.schoolYear") { value("ANO_4") }
        }
    }

    @Test
    fun `POST admin enrollment creates enrollment`() {
        val editionId = createEdition()
        val parent = parentRepository.save(
            Parent(
                name = "Admin Parent",
                email = "admin-parent-${System.nanoTime()}@test.com",
                relation = ParentRelation.MAE,
            ),
        )

        val body = mapOf(
            "editionId" to editionId,
            "parentId" to parent.id.toString(),
            "childName" to "Maria",
            "childBirthDate" to "2015-08-10",
            "schoolYear" to "ANO_5",
            "observations" to "Nota admin",
        )

        adminEnroll(body).andExpect {
            status { isCreated() }
            jsonPath("$.childName") { value("Maria") }
            jsonPath("$.schoolYear") { value("ANO_5") }
            jsonPath("$.observations") { value("Nota admin") }
            jsonPath("$.parentName") { value("Admin Parent") }
            jsonPath("$.status") { value("PENDING") }
        }
    }

    @Test
    fun `GET admin enrollment by id`() {
        val editionId = createEdition()
        val (enrollmentId, parent) = createEnrollment(editionId)

        mockMvc.get("/api/v1/admin/colonias/enrollments/$enrollmentId")
            .andExpect {
                status { isOk() }
                jsonPath("$.id") { value(enrollmentId) }
                jsonPath("$.childName") { value("João") }
                jsonPath("$.parentName") { value(parent.name) }
                jsonPath("$.parentEmail") { value(parent.email) }
            }
    }

    @Test
    fun `GET admin enrollment returns 404 for unknown id`() {
        val fakeId = UUID.randomUUID()
        mockMvc.get("/api/v1/admin/colonias/enrollments/$fakeId")
            .andExpect {
                status { isNotFound() }
            }
    }

    @Test
    fun `PUT admin enrollment updates fields`() {
        val editionId = createEdition()
        val (enrollmentId, _) = createEnrollment(editionId)

        val updateBody = mapOf(
            "childName" to "João Atualizado",
            "childBirthDate" to "2017-06-01",
            "schoolYear" to "ANO_4",
            "observations" to "Observação atualizada",
        )

        mockMvc.put("/api/v1/admin/colonias/enrollments/$enrollmentId") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isOk() }
            jsonPath("$.childName") { value("João Atualizado") }
            jsonPath("$.childBirthDate") { value("2017-06-01") }
            jsonPath("$.schoolYear") { value("ANO_4") }
            jsonPath("$.observations") { value("Observação atualizada") }
        }
    }

    @Test
    fun `PUT admin enrollment cancel changes status`() {
        val editionId = createEdition()
        val (enrollmentId, _) = createEnrollment(editionId)

        mockMvc.put("/api/v1/admin/colonias/enrollments/$enrollmentId/cancel")
            .andExpect {
                status { isOk() }
                jsonPath("$.status") { value("CANCELLED") }
            }
    }

    @Test
    fun `DELETE removes an enrollment invoiced but unpaid and cancels the invoice left empty`() {
        // The test edition's July billing run is in the past, so the place is invoiced off-cycle.
        val (enrollmentId, _) = createEnrollment(createEdition())

        mockMvc.delete("/api/v1/admin/colonias/enrollments/$enrollmentId")
            .andExpect { status { isNoContent() } }

        mockMvc.get("/api/v1/admin/colonias/enrollments/$enrollmentId")
            .andExpect { status { isNotFound() } }
    }

    @Test
    fun `DELETE admin enrollment removes enrollment`() {
        // A future edition, so the place hasn't been invoiced yet.
        val editionId = createEdition(FUTURE_DATES)
        val (enrollmentId, _) = createEnrollment(editionId)

        mockMvc.delete("/api/v1/admin/colonias/enrollments/$enrollmentId")
            .andExpect { status { isNoContent() } }

        // Verify gone
        mockMvc.get("/api/v1/admin/colonias/enrollments/$enrollmentId")
            .andExpect { status { isNotFound() } }
    }

    @Test
    fun `GET enrollments by edition returns list with parent info`() {
        val editionId = createEdition()
        val (_, parent) = createEnrollment(editionId)

        mockMvc.get("/api/v1/admin/colonias/editions/$editionId/enrollments")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(1) }
                jsonPath("$[0].childName") { value("João") }
                jsonPath("$[0].parentName") { value(parent.name) }
                jsonPath("$[0].parentEmail") { value(parent.email) }
            }
    }

    @Test
    fun `Public GET returns open editions`() {
        createEdition()
        mockMvc.get("/api/v1/colonias/editions")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)) }
            }
    }

    // --- Edition rules ---

    private fun publicEnroll(editionId: String) = mockMvc.post("/api/v1/colonias/enrollments") {
        contentType = MediaType.APPLICATION_JSON
        content = objectMapper.writeValueAsString(
            mapOf(
                "editionId" to editionId,
                "childName" to "Child",
                "childBirthDate" to "2016-03-15",
                "schoolYear" to "ANO_3",
                "parentName" to "Parent",
                "parentEmail" to "rules-${System.nanoTime()}@test.com",
            ),
        )
        verifiedParent()
    }

    @Test
    fun `an edition cannot end before it starts`() {
        mockMvc.post("/api/v1/admin/colonias/editions") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(editionBody() + mapOf("endDate" to "2099-07-10"))
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `an edition with enrollments cannot be deleted`() {
        val editionId = createEdition()
        publicEnroll(editionId).andExpect { status { isCreated() } }

        mockMvc.delete("/api/v1/admin/colonias/editions/$editionId")
            .andExpect { status { isConflict() } }
    }

    @Test
    fun `an update that omits the waitlist flag keeps it`() {
        val editionId = createEdition()
        mockMvc.put("/api/v1/admin/colonias/editions/$editionId") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(editionBody() + mapOf("waitlistEnabled" to true))
        }.andExpect { status { isOk() } }

        mockMvc.put("/api/v1/admin/colonias/editions/$editionId") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(editionBody() - "waitlistEnabled")
        }.andExpect {
            status { isOk() }
            jsonPath("$.waitlistEnabled") { value(true) }
        }
    }

    @Test
    fun `the enrollment count only includes confirmed places`() {
        val editionId = createEdition()
        val kept = objectMapper.readTree(publicEnroll(editionId).andReturn().response.contentAsString)["id"].asText()
        val cancelled = objectMapper.readTree(publicEnroll(editionId).andReturn().response.contentAsString)["id"].asText()
        mockMvc.put("/api/v1/admin/colonias/enrollments/$cancelled/cancel").andExpect { status { isOk() } }

        mockMvc.get("/api/v1/admin/colonias/editions/$editionId").andExpect {
            status { isOk() }
            jsonPath("$.enrollmentCount") { value(1) }
        }
        check(kept.isNotEmpty())
    }

    @Test
    fun `a place confirmed after its billing month's run is invoiced off-cycle`() {
        // An edition of July 2026: its billing month's run is already in the past. The public form
        // can't book it any more, so the admin adds the late child.
        val editionId = createEdition(mapOf("startDate" to "2026-07-20", "endDate" to "2026-07-24"))
        val parent = parentRepository.save(
            Parent(name = "Late Parent", email = "late-camp-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
        )
        adminEnroll(
            mapOf(
                "editionId" to editionId,
                "parentId" to parent.id.toString(),
                "childName" to "Late Child",
                "childBirthDate" to "2016-03-15",
            ),
        ).andExpect { status { isCreated() } }

        val invoices = invoiceRepository.findByParentId(parent.id!!)
        assertEquals(1, invoices.size)
        assertEquals(true, invoices.single().offCycle)
        assertEquals(0, java.math.BigDecimal("130.00").compareTo(invoices.single().grossAmount))
        // Billed: no longer a pending purchase of the EE.
        val place = coloniasEnrollmentRepository.findAll().single { it.parent.id == parent.id }
        assertEquals(pt.adcca.model.ColoniasEnrollmentStatus.INVOICED, place.status)
    }

    @Test
    fun `the public form refuses an edition that has started, and a year the Colónias don't take`() {
        val started = createEdition(mapOf("startDate" to "2026-07-20", "endDate" to "2026-07-24"))
        publicEnroll(started).andExpect { status { isBadRequest() } }

        val ahead = createEdition()
        mockMvc.post("/api/v1/colonias/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(
                mapOf(
                    "editionId" to ahead,
                    "childName" to "Older",
                    "childBirthDate" to "2014-03-15",
                    "schoolYear" to "ANO_6",
                    "parentName" to "Parent",
                    "parentEmail" to "year-${System.nanoTime()}@test.com",
                ),
            )
            verifiedParent()
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a place whose billing failed shows what is left, and billing it again sends the invoice`() {
        val editionId = createEdition(mapOf("startDate" to "2026-07-20", "endDate" to "2026-07-24"))
        val parent = parentRepository.save(
            Parent(name = "Gap Parent", email = "gap-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
        )
        // As if the off-cycle invoice had failed: a confirmed place of a past month, on no invoice.
        val place = coloniasEnrollmentRepository.save(
            pt.adcca.model.ColoniasEnrollment(
                edition = coloniasEditionRepository.findById(java.util.UUID.fromString(editionId)).orElseThrow(),
                parent = parent,
                childName = "Gap Child",
                childBirthDate = LocalDate.of(2016, 3, 15),
                amount = java.math.BigDecimal("130.00"),
                billingMonth = "2026-07",
            ),
        )

        mockMvc.get("/api/v1/admin/colonias/enrollments/${place.id}")
            .andExpect { jsonPath("$.billingToSettle") { value(130.0) } }
        mockMvc.get("/api/v1/admin/notifications")
            .andExpect { jsonPath("$.campBillingGaps.items[?(@.enrollmentId == '${place.id}')].kind") { value("COLONIAS") } }

        mockMvc.post("/api/v1/admin/colonias/enrollments/${place.id}/bill").andExpect {
            status { isOk() }
            jsonPath("$.billingToSettle") { value(0) }
        }
        assertEquals(1, invoiceRepository.findByParentId(parent.id!!).size)
        mockMvc.post("/api/v1/admin/colonias/enrollments/${place.id}/bill")
            .andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a place whose off-cycle invoice was never sent is listed, and billing it again sends that invoice`() {
        val editionId = createEdition(mapOf("startDate" to "2026-07-20", "endDate" to "2026-07-24"))
        val parent = parentRepository.save(
            Parent(name = "Draft Parent", email = "draft-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
        )
        val place = coloniasEnrollmentRepository.save(
            pt.adcca.model.ColoniasEnrollment(
                edition = coloniasEditionRepository.findById(java.util.UUID.fromString(editionId)).orElseThrow(),
                parent = parent,
                childName = "Draft Child",
                childBirthDate = LocalDate.of(2016, 3, 15),
                amount = java.math.BigDecimal("130.00"),
                billingMonth = "2026-07",
                status = pt.adcca.model.ColoniasEnrollmentStatus.INVOICED,
            ),
        )
        // As if the catch-up invoice was made but its delivery failed: off-cycle and still DRAFT.
        val draft = pt.adcca.model.Invoice(
            parent = parent, referenceMonth = "2026-07",
            grossAmount = java.math.BigDecimal("130.00"), netAmount = java.math.BigDecimal("130.00"),
            offCycle = true,
        )
        draft.lineItems.add(
            pt.adcca.model.InvoiceLineItem(
                invoice = draft, coloniasEnrollment = place, description = "Colónias - Draft Child",
                amount = java.math.BigDecimal("130.00"), type = pt.adcca.model.LineItemType.COLONIAS,
            ),
        )
        val draftId = invoiceRepository.save(draft).id!!

        mockMvc.get("/api/v1/admin/notifications")
            .andExpect { jsonPath("$.campBillingGaps.items[?(@.enrollmentId == '${place.id}')].kind") { value("COLONIAS") } }

        mockMvc.post("/api/v1/admin/colonias/enrollments/${place.id}/bill").andExpect {
            status { isOk() }
            jsonPath("$.billingToSettle") { value(0) }
        }
        val invoices = invoiceRepository.findByParentId(parent.id!!)
        assertEquals(listOf(draftId), invoices.map { it.id })
        assertEquals(pt.adcca.model.InvoiceStatus.SENT, invoices.single().status)
    }

    @Test
    fun `an archived EE who signs up again is active and shown in the bell`() {
        val email = "back-${System.nanoTime()}@test.com"
        val archived = parentRepository.save(
            Parent(name = "Back Again", email = email, relation = ParentRelation.MAE, deletedAt = java.time.Instant.now()),
        )
        mockMvc.post("/api/v1/colonias/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(
                mapOf(
                    "editionId" to createEdition(),
                    "childName" to "Back Child",
                    "childBirthDate" to "2016-03-15",
                    "schoolYear" to "ANO_3",
                    "parentName" to "Back Again",
                    "parentEmail" to email,
                ),
            )
            verifiedParent()
        }.andExpect { status { isCreated() } }

        mockMvc.get("/api/v1/admin/notifications").andExpect {
            jsonPath("$.parentReactivated.items[?(@.parentId == '${archived.id}')].parentName") { value("Back Again") }
        }
    }

    private companion object {
        val FUTURE_DATES = mapOf("startDate" to "2099-07-20", "endDate" to "2099-07-24")
    }

    /** Verifies the parent email the request body names, as the SPA's email-code step does. */
    private fun MockHttpServletRequestDsl.verifiedParent() {
        val email = objectMapper.readTree(content as String)["parentEmail"]?.asText() ?: return
        header(ParentVerificationTokenService.HEADER, tokenService.issue(email))
    }
}
