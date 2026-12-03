package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import java.time.LocalDate
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.assertj.core.api.Assertions.assertThat
import org.mockito.kotlin.whenever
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
import pt.adcca.model.Season
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.service.ParentVerificationTokenService

class FeriasDesportivasControllerIT : IntegrationTestBase() {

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
    private lateinit var seasonRepository: SeasonRepository

    @Autowired
    private lateinit var documentRepository: pt.adcca.repository.DocumentRepository

    @Autowired
    private lateinit var coGuardianRepository: pt.adcca.repository.AthleteCoGuardianRepository

    @Autowired
    private lateinit var feriasEnrollmentRepository: pt.adcca.repository.FeriasDesportivasEnrollmentRepository

    @org.springframework.test.context.bean.override.mockito.MockitoSpyBean
    private lateinit var storageService: pt.adcca.service.StorageService

    @BeforeEach
    fun ensureActiveSeason() {
        seasonRepository.findAll().filter { it.isActive }.forEach { it.isActive = false; seasonRepository.saveAndFlush(it) }
        val season = seasonRepository.findByName("2026/2027").orElseGet { seasonRepository.saveAndFlush(Season(name = "2026/2027")) }
        season.isActive = true
        seasonRepository.saveAndFlush(season)
    }

    /** A season of its own per edition: there is one edition of each type per season. */
    private fun uniqueSeason() = "T${System.nanoTime() % 10_000_000_000}"

    private fun createEditionBody(): Map<String, Any?> = mapOf(
        "name" to "Férias Verão IT ${System.nanoTime()}",
        "type" to "SUMMER",
        "startDate" to "2027-07-01",
        "endDate" to "2027-07-15",
        "season" to uniqueSeason(),
        "observations" to "Test",
        "maxCapacity" to 30,
        "pricePerDayAthlete" to 25.00,
        "pricePerDayNonAthlete" to 30.00,
        "pricePerWeekAthlete" to 90.00,
        "pricePerWeekNonAthlete" to 110.00,
    )

    private fun createEdition(overrides: Map<String, Any?> = emptyMap()): String {
        val result = mockMvc.post("/api/v1/admin/ferias-desportivas/editions") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(createEditionBody() + overrides)
        }.andReturn()
        return objectMapper.readTree(result.response.contentAsString)["id"].asText()
    }

    private fun createEnrollment(
        editionId: String? = null,
        days: List<String> = listOf("2027-07-06", "2027-07-07"),
        birthDate: String = "2015-03-10",
    ): Pair<String, String> {
        val eid = editionId ?: createEdition()

        val parent = parentRepository.save(
            Parent(
                name = "Test Parent ${System.nanoTime()}",
                email = "test-${System.nanoTime()}@test.com",
                relation = ParentRelation.MAE,
            ),
        )

        val body = mapOf(
            "editionId" to eid,
            "parentId" to parent.id.toString(),
            "childName" to "Test Child",
            "childBirthDate" to birthDate,
            "healthDeclaration" to true,
            "childNif" to "123456789",
            "isAdccaAthlete" to true,
            "selectedDays" to days,
        )

        val result = mockMvc.post("/api/v1/admin/ferias-desportivas/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andReturn()
        val enrollmentId = objectMapper.readTree(result.response.contentAsString)["id"].asText()
        return eid to enrollmentId
    }

    // The same payload shape the admin form sends.
    @Test
    fun `POST creates edition with prices and daily programs`() {
        val body = mapOf(
            "name" to "Férias Verão IT ${System.nanoTime()}",
            "type" to "SUMMER",
            "startDate" to "2027-07-01",
            "endDate" to "2027-07-03",
            "season" to uniqueSeason(),
            "waitlistEnabled" to false,
            "pricePerDayAthlete" to 25,
            "pricePerDayNonAthlete" to 30,
            "pricePerWeekAthlete" to 90,
            "pricePerWeekNonAthlete" to 110,
            "pricePerEditionAthlete" to 150,
            "pricePerEditionNonAthlete" to 180,
            "dailyPrograms" to listOf(
                mapOf("date" to "2027-07-01", "programName" to null),
                mapOf("date" to "2027-07-02", "programName" to "Praia"),
            ),
        )
        mockMvc.post("/api/v1/admin/ferias-desportivas/editions") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.type") { value("SUMMER") }
            jsonPath("$.isOpen") { value(true) }
            jsonPath("$.pricePerDayAthlete") { value(25.00) }
            jsonPath("$.pricePerEditionAthlete") { value(150.00) }
            jsonPath("$.dailyPrograms.length()") { value(2) }
        }
    }

    @Test
    fun `an admin can ask to upload a poster for an edition, as an image only`() {
        val editionId = createEdition()
        fun posterUpload(fileType: String) = mockMvc.post("/api/v1/admin/documents/upload-url") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(
                mapOf(
                    "entityType" to "FERIAS_EDITION",
                    "entityId" to editionId,
                    "docType" to "FERIAS_POSTER",
                    "fileName" to "cartaz",
                    "contentType" to fileType,
                    "fileSize" to 2048,
                ),
            )
        }

        posterUpload("image/png").andExpect { status { isOk() } }
        posterUpload("application/pdf").andExpect { status { isBadRequest() } }

        // Not confirmed yet, so the edition has no poster to show.
        mockMvc.get("/api/v1/admin/ferias-desportivas/editions/$editionId")
            .andExpect { jsonPath("$.posterUrl") { doesNotExist() } }
    }

    @Test
    fun `an admin can remove an edition's poster`() {
        org.mockito.kotlin.doNothing().whenever(storageService).deleteObject(org.mockito.kotlin.any())
        val editionId = createEdition()
        documentRepository.save(
            pt.adcca.model.Document(
                entityType = pt.adcca.model.enums.EntityType.FERIAS_EDITION,
                entityId = java.util.UUID.fromString(editionId),
                docType = pt.adcca.model.enums.DocumentType.FERIAS_POSTER,
                fileName = "cartaz.png",
                contentType = "image/png",
                s3Key = "documents/FERIAS_EDITION/$editionId/FERIAS_POSTER/cartaz.png",
                status = pt.adcca.model.enums.DocumentStatus.ACTIVE,
            ),
        )
        mockMvc.delete("/api/v1/admin/ferias-desportivas/editions/$editionId/poster")
            .andExpect { status { isNoContent() } }
        assertThat(
            documentRepository.findByEntityTypeAndEntityId(
                pt.adcca.model.enums.EntityType.FERIAS_EDITION,
                java.util.UUID.fromString(editionId),
            ),
        ).isEmpty()
        mockMvc.delete("/api/v1/admin/ferias-desportivas/editions/${java.util.UUID.randomUUID()}/poster")
            .andExpect { status { isNotFound() } }
    }

    @Test
    fun `an admin can bill a booking again`() {
        val (_, enrollmentId) = createEnrollment()

        // Billing runs after the commit; the response shows what is still to settle meanwhile.
        mockMvc.post("/api/v1/admin/ferias-desportivas/enrollments/$enrollmentId/bill")
            .andExpect {
                status { isOk() }
                jsonPath("$.id") { value(enrollmentId) }
                jsonPath("$.billingToSettle") { exists() }
            }
        mockMvc.post("/api/v1/admin/ferias-desportivas/enrollments/${java.util.UUID.randomUUID()}/bill")
            .andExpect { status { isNotFound() } }
    }

    @Test
    fun `an edition with daily programs can be saved again, its days updated in place`() {
        val body = createEditionBody() + mapOf(
            "dailyPrograms" to listOf(
                mapOf("date" to "2027-07-01", "programName" to "Futsal"),
                mapOf("date" to "2027-07-02", "programName" to "Natação"),
            ),
        )
        val id = objectMapper.readTree(
            mockMvc.post("/api/v1/admin/ferias-desportivas/editions") {
                contentType = MediaType.APPLICATION_JSON
                content = objectMapper.writeValueAsString(body)
            }.andReturn().response.contentAsString,
        )["id"].asText()

        mockMvc.put("/api/v1/admin/ferias-desportivas/editions/$id") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(
                body + mapOf(
                    "dailyPrograms" to listOf(
                        mapOf("date" to "2027-07-01", "programName" to "Futsal e xadrez"),
                        mapOf("date" to "2027-07-05", "programName" to "Praia"),
                    ),
                ),
            )
        }.andExpect {
            status { isOk() }
            jsonPath("$.dailyPrograms.length()") { value(2) }
            jsonPath("$.dailyPrograms[?(@.date == '2027-07-01')].programName") { value("Futsal e xadrez") }
        }
    }

    @Test
    fun `GET lists editions`() {
        createEdition()
        mockMvc.get("/api/v1/admin/ferias-desportivas/editions")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)) }
            }
    }

    @Test
    fun `PUT close and open edition`() {
        val id = createEdition()

        mockMvc.put("/api/v1/admin/ferias-desportivas/editions/$id/close")
            .andExpect {
                status { isOk() }
                jsonPath("$.isOpen") { value(false) }
            }

        mockMvc.put("/api/v1/admin/ferias-desportivas/editions/$id/open")
            .andExpect {
                status { isOk() }
                jsonPath("$.isOpen") { value(true) }
            }
    }

    @Test
    fun `DELETE removes edition`() {
        val id = createEdition()

        mockMvc.delete("/api/v1/admin/ferias-desportivas/editions/$id")
            .andExpect { status { isNoContent() } }
    }

    @Test
    fun `POST enrollment of a new child uses the non-athlete price`() {
        val editionId = createEdition()


        val body = mapOf(
            "editionId" to editionId,
            "parentName" to "FD Parent",
            "parentEmail" to "fd-${System.nanoTime()}@test.com",
            "childName" to "João",
            "childBirthDate" to "2015-03-10",
            "healthDeclaration" to true,
            "childNif" to "123456789",
            "selectedDays" to listOf("2027-07-06", "2027-07-07", "2027-07-08"),
        )

        mockMvc.post("/api/v1/ferias-desportivas/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
            verifiedParent()
        }.andExpect {
            status { isCreated() }
            // A new child pays the non-athlete rate: 3 days x 30.00
            jsonPath("$.amount") { value(90.00) }
            jsonPath("$.billingMonth") { value("2027-07") }
            jsonPath("$.childName") { value("João") }
            jsonPath("$.status") { value("PENDING") }
        }
    }

    @Test
    fun `public enrollment of an existing athlete requires its parent's verification`() {
        val editionId = createEdition()
        val parent = parentRepository.save(
            Parent(name = "Owner", email = "fd-owner-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
        )
        val athlete = athleteRepository.save(
            Athlete(name = "Owned", birthDate = LocalDate.of(2015, 3, 10), gender = Gender.M, parent = parent),
        )
        val body = objectMapper.writeValueAsString(
            mapOf(
                "editionId" to editionId,
                "athleteId" to athlete.id.toString(),
                "childName" to "Owned",
                "childBirthDate" to "2015-03-10",
                "healthDeclaration" to true,
                "childNif" to "123456789",
                "selectedDays" to listOf("2027-07-06"),
            ),
        )

        mockMvc.post("/api/v1/ferias-desportivas/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = body
        }.andExpect { status { isForbidden() } }

        mockMvc.post("/api/v1/ferias-desportivas/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            header(ParentVerificationTokenService.HEADER, tokenService.issue(parent.email))
            content = body
        }.andExpect {
            status { isCreated() }
            // A verified existing ADCCA athlete gets the athlete rate (1 day x 25.00)
            jsonPath("$.amount") { value(25.00) }
        }
    }

    @Test
    fun `an athlete signed up on the public form is booked with the club's birth date, not the typed one`() {
        val editionId = createEdition()
        val parent = parentRepository.save(
            Parent(name = "Owner", email = "fd-age-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
        )
        val athlete = athleteRepository.save(
            Athlete(name = "Club Name", birthDate = LocalDate.of(2005, 3, 10), gender = Gender.M, parent = parent),
        )
        val body = objectMapper.writeValueAsString(
            mapOf(
                "editionId" to editionId,
                "athleteId" to athlete.id.toString(),
                "childName" to "Typed",
                "childBirthDate" to "2016-03-10",
                "healthDeclaration" to true,
                "childNif" to "123456789",
                "selectedDays" to listOf("2027-07-06"),
            ),
        )

        // 22 in 2027 by the club's record: too old, whatever the form said.
        mockMvc.post("/api/v1/ferias-desportivas/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            header(ParentVerificationTokenService.HEADER, tokenService.issue(parent.email))
            content = body
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a new child cannot claim the ADCCA athlete price`() {
        val editionId = createEdition()
        val body = mapOf(
            "editionId" to editionId,
            "parentName" to "FD Parent",
            "parentEmail" to "fd-claim-${System.nanoTime()}@test.com",
            "childName" to "New Child",
            "childBirthDate" to "2015-03-10",
            "healthDeclaration" to true,
            "childNif" to "123456789",
            "isAdccaAthlete" to true,
            "selectedDays" to listOf("2027-07-06"),
        )

        mockMvc.post("/api/v1/ferias-desportivas/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
            verifiedParent()
        }.andExpect {
            status { isCreated() }
            // 1 day at the non-athlete rate (30.00), not the athlete rate (25.00)
            jsonPath("$.amount") { value(30.00) }
        }
    }

    @Test
    fun `children turning 6 to 13 in the edition's year are taken, others refused`() {
        val editionId = createEdition() // starts 2027-07-01
        fun enrollWith(birthDate: String, nif: String = "123456789") = mockMvc.post("/api/v1/ferias-desportivas/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(
                mapOf(
                    "editionId" to editionId,
                    "parentName" to "FD Parent",
                    "parentEmail" to "fd-age-${System.nanoTime()}@test.com",
                    "childName" to "Age Child",
                    "childBirthDate" to birthDate,
                    "healthDeclaration" to true,
                    "childNif" to nif,
                    "selectedDays" to listOf("2027-07-06"),
                ),
            )
            verifiedParent()
        }

        // Turning 5 in 2027, and 14.
        for (tooYoungOrOld in listOf("2022-01-01", "2013-12-31")) {
            enrollWith(tooYoungOrOld).andExpect {
                status { isBadRequest() }
                jsonPath("$.detail") { value(org.hamcrest.Matchers.containsString("dos 6 (1.º ano) aos 13 anos (7.º ano)")) }
            }
        }
        // Turning 6 only on 31 December, and turning 13 on 1 January.
        // Two different children, so two different NIFs.
        for ((eligible, nif) in listOf("2021-12-31" to "123456789", "2014-01-01" to "234567899")) {
            enrollWith(eligible, nif).andExpect { status { isCreated() } }
        }
    }

    @Test
    fun `a new child needs a valid NIF, an existing athlete brings theirs`() {
        val editionId = createEdition()
        fun body(email: String, nif: String?, athleteId: String? = null) = objectMapper.writeValueAsString(
            mapOf(
                "editionId" to editionId,
                "athleteId" to athleteId,
                "parentName" to "FD Parent",
                "parentEmail" to email,
                "childName" to "Nif Child",
                "childBirthDate" to "2015-03-10",
                "healthDeclaration" to true,
                "childNif" to nif,
                "selectedDays" to listOf("2027-07-06"),
            ),
        )
        val email = "fd-nif-${System.nanoTime()}@test.com"
        fun post(json: String, token: String? = null) = mockMvc.post("/api/v1/ferias-desportivas/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = json
            header(ParentVerificationTokenService.HEADER, token ?: tokenService.issue(email))
        }

        post(body(email, null)).andExpect {
            status { isBadRequest() }
            jsonPath("$.detail") { value("O NIF da criança é obrigatório") }
        }
        post(body(email, "123456780")).andExpect { status { isBadRequest() } }

        val parent = parentRepository.save(
            Parent(name = "Owner", email = "fd-nif-owner-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
        )
        val athlete = athleteRepository.save(
            Athlete(name = "Nif Athlete", birthDate = LocalDate.of(2015, 3, 10), gender = Gender.M, parent = parent)
                .apply { nif = "123456789" },
        )
        val created = post(body(parent.email, null, athlete.id.toString()), tokenService.issue(parent.email))
            .andExpect { status { isCreated() } }.andReturn()
        val enrollmentId = objectMapper.readTree(created.response.contentAsString)["id"].asText()
        mockMvc.get("/api/v1/admin/ferias-desportivas/enrollments/$enrollmentId")
            .andExpect { jsonPath("$.childNif") { value("123456789") } }
    }

    @Test
    fun `a new child with an athlete's NIF is sent to the athlete path`() {
        val editionId = createEdition()
        val owner = parentRepository.save(
            Parent(name = "Owner", email = "fd-dup-owner-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
        )
        val nif = "234567899"
        athleteRepository.save(
            Athlete(name = "Real Athlete", birthDate = LocalDate.of(2015, 3, 10), gender = Gender.M, parent = owner)
                .apply { this.nif = nif },
        )
        val email = "fd-dup-${System.nanoTime()}@test.com"
        mockMvc.post("/api/v1/ferias-desportivas/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            header(ParentVerificationTokenService.HEADER, tokenService.issue(email))
            content = objectMapper.writeValueAsString(
                mapOf(
                    "editionId" to editionId,
                    "parentName" to "Someone",
                    "parentEmail" to email,
                    "childName" to "Not Really New",
                    "childBirthDate" to "2015-03-10",
                    "healthDeclaration" to true,
                    "childNif" to nif,
                    "selectedDays" to listOf("2027-07-06"),
                ),
            )
        }.andExpect {
            status { isBadRequest() }
            jsonPath("$.detail") { value(org.hamcrest.Matchers.containsString("já é atleta da ADCCA")) }
        }
    }

    @Test
    fun `an athlete's NIF alone tells a stranger nothing`() {
        // Given an athlete whose NIF a stranger knows, but not the birth date
        val editionId = createEdition()
        val owner = parentRepository.save(
            Parent(name = "Owner", email = "fd-probe-owner-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
        )
        val nif = "245678905"
        athleteRepository.save(
            Athlete(name = "Real Athlete", birthDate = LocalDate.of(2015, 3, 10), gender = Gender.M, parent = owner)
                .apply { this.nif = nif },
        )
        val email = "fd-probe-${System.nanoTime()}@test.com"
        fun child(nifValue: String, birth: String) = mapOf(
            "childName" to "Probe",
            "childBirthDate" to birth,
            "childNif" to nifValue,
            "selectedDays" to listOf("2027-07-06"),
        )

        // When they book that NIF as a new child, and again as a sibling, with another birth date
        mockMvc.post("/api/v1/ferias-desportivas/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            header(ParentVerificationTokenService.HEADER, tokenService.issue(email))
            content = objectMapper.writeValueAsString(
                mapOf(
                    "editionId" to editionId,
                    "parentName" to "Stranger",
                    "parentEmail" to email,
                    "healthDeclaration" to true,
                    "siblings" to listOf(child(nif, "2016-04-11")),
                ) + child("256789010", "2016-05-12"),
            )
        }.andExpect {
            // Then both are booked as anyone's child would be, at the non-athlete rate
            status { isCreated() }
        }
        val booked = feriasEnrollmentRepository.findByEditionId(java.util.UUID.fromString(editionId))
        assertThat(booked).hasSize(2).noneMatch { it.isAdccaAthlete || it.athlete != null }
    }

    @Test
    fun `a child has one booking per edition, kept by the guardian who made it`() {
        val editionId = createEdition()
        fun book(email: String, name: String, day: String) = mockMvc.post("/api/v1/ferias-desportivas/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            header(ParentVerificationTokenService.HEADER, tokenService.issue(email))
            content = objectMapper.writeValueAsString(
                mapOf(
                    "editionId" to editionId,
                    "parentName" to "Parent",
                    "parentEmail" to email,
                    "childName" to name,
                    "childBirthDate" to "2015-03-10",
                    "healthDeclaration" to true,
                    "childNif" to "345678907",
                    "selectedDays" to listOf(day),
                ),
            )
        }

        val first = "fd-a-${System.nanoTime()}@test.com"
        book(first, "Maria Silva", "2027-07-06").andExpect { status { isCreated() } }
        book("fd-b-${System.nanoTime()}@test.com", "Maria S.", "2027-07-06").andExpect { status { isConflict() } }
        // Another guardian can't add other days either: the same NIF is the same child.
        book("fd-c-${System.nanoTime()}@test.com", "Maria S.", "2027-07-07").andExpect { status { isConflict() } }
        // The guardian who booked can: the day joins the same booking.
        book(first, "Maria Silva", "2027-07-07").andExpect {
            status { isCreated() }
            jsonPath("$.merged") { value(true) }
            jsonPath("$.selectedDays.length()") { value(2) }
        }
    }

    @Test
    fun `a public enrollment needs the health declaration`() {
        val editionId = createEdition()
        mockMvc.post("/api/v1/ferias-desportivas/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(
                mapOf(
                    "editionId" to editionId,
                    "parentName" to "FD Parent",
                    "parentEmail" to "fd-health-${System.nanoTime()}@test.com",
                    "childName" to "Health Child",
                    "childBirthDate" to "2015-03-10",
                    "selectedDays" to listOf("2027-07-06"),
                ),
            )
            verifiedParent()
        }.andExpect {
            status { isBadRequest() }
            jsonPath("$.errors.healthDeclaration") { value(org.hamcrest.Matchers.containsString("declarações")) }
        }
    }

    @Test
    fun `an enrollment without days is rejected`() {
        val editionId = createEdition()
        val body = mapOf(
            "editionId" to editionId,
            "parentName" to "FD Parent",
            "parentEmail" to "fd-neg-${System.nanoTime()}@test.com",
            "childName" to "New Child",
            "childBirthDate" to "2015-03-10",
            "healthDeclaration" to true,
            "childNif" to "123456789",
            "selectedDays" to emptyList<String>(),
        )

        mockMvc.post("/api/v1/ferias-desportivas/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
            verifiedParent()
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a day selected twice is charged once`() {
        val editionId = objectMapper.readTree(
            mockMvc.post("/api/v1/admin/ferias-desportivas/editions") {
                contentType = MediaType.APPLICATION_JSON
                content = objectMapper.writeValueAsString(
                    createEditionBody() + mapOf(
                        "pricePerDayAthlete" to 25.00,
                        "pricePerDayNonAthlete" to 30.00,
                        "pricePerWeekAthlete" to 90.00,
                        "pricePerWeekNonAthlete" to 110.00,
                    ),
                )
            }.andReturn().response.contentAsString,
        )["id"].asText()
        mockMvc.put("/api/v1/admin/ferias-desportivas/editions/$editionId/open")
        val body = mapOf(
            "editionId" to editionId,
            "parentName" to "FD Parent",
            "parentEmail" to "fd-dup-${System.nanoTime()}@test.com",
            "childName" to "New Child",
            "childBirthDate" to "2015-03-10",
            "healthDeclaration" to true,
            "childNif" to "123456789",
            "selectedDays" to listOf("2027-07-01", "2027-07-01"),
        )

        mockMvc.post("/api/v1/ferias-desportivas/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
            verifiedParent()
        }.andExpect {
            status { isCreated() }
            jsonPath("$.selectedDays.length()") { value(1) }
            jsonPath("$.amount") { value(30.00) }
        }
    }

    @Test
    fun `Public GET returns only open editions`() {
        createEdition() // creates an open one

        mockMvc.get("/api/v1/ferias-desportivas/editions")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)) }
            }
    }

    @Test
    fun `POST creates edition with CHRISTMAS type`() {
        val body = mapOf(
            "name" to "Férias Natal IT ${System.nanoTime()}",
            "type" to "CHRISTMAS",
            "startDate" to "2026-12-20",
            "endDate" to "2027-01-03",
            "season" to uniqueSeason(),
            "observations" to "Test Natal",
            "maxCapacity" to 25,
            "pricePerDayAthlete" to 20.00,
            "pricePerDayNonAthlete" to 25.00,
        )

        mockMvc.post("/api/v1/admin/ferias-desportivas/editions") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.type") { value("CHRISTMAS") }
            jsonPath("$.name") { exists() }
        }
    }

    @Test
    fun `POST creates edition with EASTER type`() {
        val body = mapOf(
            "name" to "Férias Páscoa IT ${System.nanoTime()}",
            "type" to "EASTER",
            "startDate" to "2027-04-07",
            "endDate" to "2027-04-18",
            "season" to uniqueSeason(),
            "pricePerWeekAthlete" to 80.00,
            "pricePerWeekNonAthlete" to 100.00,
        )

        mockMvc.post("/api/v1/admin/ferias-desportivas/editions") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.type") { value("EASTER") }
        }
    }

    @Test
    fun `POST creates edition with SEPTEMBER type`() {
        val body = mapOf(
            "name" to "Férias Setembro IT ${System.nanoTime()}",
            "type" to "SEPTEMBER",
            "startDate" to "2026-09-01",
            "endDate" to "2026-09-12",
            "season" to uniqueSeason(),
            "pricePerDayAthlete" to 22.00,
            "pricePerDayNonAthlete" to 28.00,
        )

        mockMvc.post("/api/v1/admin/ferias-desportivas/editions") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.type") { value("SEPTEMBER") }
        }
    }

    @Test
    fun `GET editions filtered by type`() {
        val season = uniqueSeason()
        createEdition(mapOf("season" to season))

        mockMvc.get("/api/v1/admin/ferias-desportivas/editions") {
            param("season", season)
            param("type", "SUMMER")
        }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)) }
            jsonPath("$[0].type") { value("SUMMER") }
        }
    }

    @Test
    fun `POST with invalid type returns 400`() {
        val body = mapOf(
            "name" to "Invalid",
            "type" to "INVALID_TYPE",
            "startDate" to "2027-07-01",
            "endDate" to "2027-07-15",
            "season" to uniqueSeason(),
            "pricePerDayAthlete" to 20.00,
            "pricePerDayNonAthlete" to 25.00,
        )

        mockMvc.post("/api/v1/admin/ferias-desportivas/editions") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    // --- Admin Enrollment CRUD ---

    @Test
    fun `GET enrollment by id returns enrollment details`() {
        val (_, enrollmentId) = createEnrollment()

        mockMvc.get("/api/v1/admin/ferias-desportivas/enrollments/$enrollmentId")
            .andExpect {
                status { isOk() }
                jsonPath("$.id") { value(enrollmentId) }
                jsonPath("$.childName") { value("Test Child") }
                jsonPath("$.parentName") { exists() }
                jsonPath("$.parentEmail") { exists() }
                jsonPath("$.status") { value("PENDING") }
            }
    }

    @Test
    fun `GET enrollments by edition returns list`() {
        val (editionId, _) = createEnrollment()

        mockMvc.get("/api/v1/admin/ferias-desportivas/editions/$editionId/enrollments")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)) }
                jsonPath("$[0].parentName") { exists() }
            }
    }

    @Test
    fun `POST admin creates enrollment`() {
        val editionId = createEdition()

        val parent = parentRepository.save(
            Parent(
                name = "Admin Parent",
                email = "admin-parent-${System.nanoTime()}@test.com",
                relation = ParentRelation.PAI,
            ),
        )

        val body = mapOf(
            "editionId" to editionId,
            "parentId" to parent.id.toString(),
            "childName" to "Admin Child",
            "childBirthDate" to "2016-06-15",
            "healthDeclaration" to true,
            "childNif" to "123456789",
            "isAdccaAthlete" to false,
            "selectedDays" to listOf("2027-07-06"),
            "observations" to "Created by admin",
        )

        mockMvc.post("/api/v1/admin/ferias-desportivas/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.childName") { value("Admin Child") }
            jsonPath("$.isAdccaAthlete") { value(false) }
            jsonPath("$.totalAmount") { value(30.00) } // non-athlete price
            jsonPath("$.observations") { value("Created by admin") }
        }
    }

    @Test
    fun `PUT updates enrollment`() {
        val (_, enrollmentId) = createEnrollment()

        val updateBody = mapOf(
            "childName" to "Updated Name",
            "childBirthDate" to "2016-01-15",
            "healthDeclaration" to true,
            "childNif" to "123456789",
            "isAdccaAthlete" to false,
            "observations" to "Updated obs",
        )

        mockMvc.put("/api/v1/admin/ferias-desportivas/enrollments/$enrollmentId") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isOk() }
            jsonPath("$.childName") { value("Updated Name") }
            jsonPath("$.childBirthDate") { value("2016-01-15") }
            // The rate changes only through a change of days, which reprices the booking.
            jsonPath("$.isAdccaAthlete") { value(true) }
            jsonPath("$.observations") { value("Updated obs") }
        }
    }

    @Test
    fun `PUT cancel sets status to CANCELLED`() {
        val (_, enrollmentId) = createEnrollment()

        mockMvc.put("/api/v1/admin/ferias-desportivas/enrollments/$enrollmentId/cancel")
            .andExpect {
                status { isOk() }
                jsonPath("$.status") { value("CANCELLED") }
            }
    }

    @Test
    fun `PUT cancel on already cancelled returns 400`() {
        val (_, enrollmentId) = createEnrollment()

        // Cancel first time
        mockMvc.put("/api/v1/admin/ferias-desportivas/enrollments/$enrollmentId/cancel")
            .andExpect { status { isOk() } }

        // Cancel again
        mockMvc.put("/api/v1/admin/ferias-desportivas/enrollments/$enrollmentId/cancel")
            .andExpect { status { isBadRequest() } }
    }

    @Test
    fun `DELETE removes enrollment`() {
        // A future edition, so the place hasn't been invoiced yet.
        val (_, enrollmentId) = createEnrollment(
            createEdition(mapOf("startDate" to "2099-07-01", "endDate" to "2099-07-15")),
            days = listOf("2099-07-06"),
            birthDate = "2090-03-10",
        )

        mockMvc.delete("/api/v1/admin/ferias-desportivas/enrollments/$enrollmentId")
            .andExpect { status { isNoContent() } }

        // Verify it's gone
        mockMvc.get("/api/v1/admin/ferias-desportivas/enrollments/$enrollmentId")
            .andExpect { status { isNotFound() } }
    }

    @Test
    fun `DELETE non-existing enrollment returns 404`() {
        val fakeId = java.util.UUID.randomUUID()
        mockMvc.delete("/api/v1/admin/ferias-desportivas/enrollments/$fakeId")
            .andExpect { status { isNotFound() } }
    }

    // --- Public: All editions for active season ---

    @Test
    fun `GET all editions returns open and closed for active season`() {
        // An open edition and a closed one in the active season
        createEdition(mapOf("season" to "2026/2027", "type" to "SEPTEMBER"))
        val closedId = createEdition(mapOf("season" to "2026/2027", "type" to "EASTER"))
        mockMvc.put("/api/v1/admin/ferias-desportivas/editions/$closedId/close")
            .andExpect { status { isOk() } }

        // Call the public /all endpoint
        mockMvc.get("/api/v1/ferias-desportivas/editions/all")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(org.hamcrest.Matchers.greaterThanOrEqualTo(2)) }
            }
    }

    @Test
    fun `a férias edition cannot end before it starts`() {
        mockMvc.post("/api/v1/admin/ferias-desportivas/editions") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(createEditionBody() + mapOf("endDate" to "2027-06-30"))
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a férias edition with enrollments cannot be deleted`() {
        val editionId = createEdition()
        mockMvc.post("/api/v1/ferias-desportivas/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(
                mapOf(
                    "editionId" to editionId,
                    "parentName" to "FD Parent",
                    "parentEmail" to "fd-del-${System.nanoTime()}@test.com",
                    "childName" to "Child",
                    "childBirthDate" to "2015-03-10",
                    "healthDeclaration" to true,
                    "childNif" to "123456789",
                    "selectedDays" to listOf("2027-07-06"),
                ),
            )
            verifiedParent()
        }.andExpect { status { isCreated() } }

        mockMvc.delete("/api/v1/admin/ferias-desportivas/editions/$editionId")
            .andExpect { status { isConflict() } }
    }

    /** Verifies the parent email the request body names, as the SPA's email-code step does. */
    private fun MockHttpServletRequestDsl.verifiedParent() {
        val email = objectMapper.readTree(content as String)["parentEmail"]?.asText() ?: return
        header(ParentVerificationTokenService.HEADER, tokenService.issue(email))
    }

    @Test
    fun `the admin previews and applies a change of days, and previews a cancellation`() {
        val (_, enrollmentId) = createEnrollment(days = listOf("2027-07-06", "2027-07-07"))
        val change = objectMapper.writeValueAsString(
            mapOf("selectedDays" to listOf("2027-07-06", "2027-07-07", "2027-07-08"), "isAdccaAthlete" to true),
        )

        mockMvc.post("/api/v1/admin/ferias-desportivas/enrollments/$enrollmentId/changes/preview") {
            contentType = MediaType.APPLICATION_JSON
            content = change
        }.andExpect {
            status { isOk() }
            jsonPath("$.oldTotal") { value(50.00) }
            jsonPath("$.newTotal") { value(75.00) }
            jsonPath("$.fullDays.length()") { value(0) }
        }

        mockMvc.put("/api/v1/admin/ferias-desportivas/enrollments/$enrollmentId/changes") {
            contentType = MediaType.APPLICATION_JSON
            content = change
        }.andExpect {
            status { isOk() }
            jsonPath("$.selectedDays.length()") { value(3) }
            jsonPath("$.totalAmount") { value(75.00) }
        }

        mockMvc.get("/api/v1/admin/ferias-desportivas/enrollments/$enrollmentId/cancel/preview").andExpect {
            status { isOk() }
            jsonPath("$.newTotal") { value(0) }
        }

        mockMvc.put("/api/v1/admin/ferias-desportivas/enrollments/$enrollmentId/changes") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("selectedDays" to emptyList<String>(), "isAdccaAthlete" to true))
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a season has one edition of each type`() {
        val season = uniqueSeason()
        createEdition(mapOf("season" to season))
        mockMvc.post("/api/v1/admin/ferias-desportivas/editions") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(createEditionBody() + mapOf("season" to season))
        }.andExpect { status { isConflict() } }
    }

    @Test
    fun `an edition can't drop or close a booked day`() {
        val (editionId, _) = createEnrollment(days = listOf("2027-07-06"))
        mockMvc.put("/api/v1/admin/ferias-desportivas/editions/$editionId") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(
                createEditionBody() + mapOf(
                    "dailyPrograms" to listOf(mapOf("date" to "2027-07-06", "closed" to true)),
                ),
            )
        }.andExpect { status { isConflict() } }
    }

    @Test
    fun `a waiting child is offered a freed day and the parent takes it in the portal`() {
        val editionId = createEdition(mapOf("maxCapacity" to 1, "waitlistEnabled" to true))
        val (_, firstId) = createEnrollment(editionId = editionId, days = listOf("2027-07-06"))

        // A second child: the day is full, so they wait.
        val parent = parentRepository.save(
            Parent(name = "Waiting Parent", email = "wait-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
        )
        mockMvc.post("/api/v1/admin/ferias-desportivas/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(
                mapOf(
                    "editionId" to editionId, "parentId" to parent.id.toString(), "childName" to "Waiting Child",
                    "childBirthDate" to "2016-02-02", "childNif" to "234567899", "selectedDays" to listOf("2027-07-06"),
                ),
            )
        }.andExpect {
            status { isCreated() }
            jsonPath("$.waitlisted") { value(true) }
        }

        mockMvc.put("/api/v1/admin/ferias-desportivas/enrollments/$firstId/cancel").andExpect { status { isOk() } }

        val waitlist = mockMvc.get("/api/v1/admin/ferias-desportivas/editions/$editionId/waitlist")
            .andExpect {
                status { isOk() }
                jsonPath("$[0].offerDays[0]") { value("2027-07-06") }
            }.andReturn()
        val token = tokenService.issue(parent.email)
        val camps = mockMvc.get("/api/v1/parent/camps") {
            header(ParentVerificationTokenService.HEADER, token)
        }.andReturn()
        val offerId = objectMapper.readTree(camps.response.contentAsString)
            .first { it["offer"] != null && !it["offer"].isNull }["offer"]["id"].asText()
        org.junit.jupiter.api.Assertions.assertNotNull(waitlist)

        mockMvc.post("/api/v1/parent/ferias-offers/$offerId/answer") {
            header(ParentVerificationTokenService.HEADER, token)
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("acceptedDays" to listOf("2027-07-06")))
        }.andExpect {
            status { isOk() }
            jsonPath("$[?(@.waitlisted == false)].days[0]") { value("2027-07-06") }
        }
    }

    @Test
    fun `a co-guardian sees a waiting child's booking but not its offer, which only the main EE answers`() {
        val editionId = createEdition(mapOf("maxCapacity" to 1, "waitlistEnabled" to true))
        val (_, firstId) = createEnrollment(editionId = editionId, days = listOf("2027-07-06"))
        val stamp = System.nanoTime()
        val main = parentRepository.save(Parent(name = "Main", email = "main-$stamp@test.com", relation = ParentRelation.MAE))
        val co = parentRepository.save(Parent(name = "Co", email = "co-$stamp@test.com", relation = ParentRelation.PAI))
        val athlete = athleteRepository.save(
            Athlete(name = "Shared Kid", birthDate = LocalDate.of(2016, 2, 2), gender = Gender.M, parent = main),
        )
        coGuardianRepository.save(pt.adcca.model.AthleteCoGuardian(athlete = athlete, parent = co))
        mockMvc.post("/api/v1/admin/ferias-desportivas/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(
                mapOf(
                    "editionId" to editionId, "athleteId" to athlete.id.toString(), "childName" to "Shared Kid",
                    "childBirthDate" to "2016-02-02", "childNif" to "234567899", "selectedDays" to listOf("2027-07-06"),
                ),
            )
        }.andExpect { jsonPath("$.waitlisted") { value(true) } }
        mockMvc.put("/api/v1/admin/ferias-desportivas/enrollments/$firstId/cancel").andExpect { status { isOk() } }

        mockMvc.get("/api/v1/parent/camps") {
            header(ParentVerificationTokenService.HEADER, tokenService.issue(main.email))
        }.andExpect { jsonPath("$[?(@.waitlisted == true)].offer.id") { exists() } }
        mockMvc.get("/api/v1/parent/camps") {
            header(ParentVerificationTokenService.HEADER, tokenService.issue(co.email))
        }.andExpect {
            jsonPath("$[?(@.waitlisted == true)].childName") { value("Shared Kid") }
            jsonPath("$[?(@.waitlisted == true)].offer.id") { doesNotExist() }
        }
    }

    @Test
    fun `siblings signed up on one form are linked and get the sibling discount`() {
        val editionId = createEdition(mapOf("siblingDiscountPercent" to 10))
        val email = "fd-sib-${System.nanoTime()}@test.com"
        val body = mapOf(
            "editionId" to editionId,
            "parentName" to "Sibling Parent",
            "parentEmail" to email,
            "childName" to "Irmão Um",
            "childBirthDate" to "2015-03-10",
            "healthDeclaration" to true,
            "childNif" to "123456789",
            "siblingDiscount" to true,
            "selectedDays" to listOf("2027-07-06"),
            "siblings" to listOf(
                mapOf(
                    "childName" to "Irmã Dois",
                    "childBirthDate" to "2017-05-05",
                    "childNif" to "234567899",
                    "selectedDays" to listOf("2027-07-06", "2027-07-07"),
                ),
            ),
        )

        val created = mockMvc.post("/api/v1/ferias-desportivas/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            header(ParentVerificationTokenService.HEADER, tokenService.issue(email))
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.amount") { value(27.00) } // 30 less 10%
        }.andReturn()
        val firstId = objectMapper.readTree(created.response.contentAsString)["id"].asText()

        mockMvc.get("/api/v1/admin/ferias-desportivas/enrollments/$firstId").andExpect {
            status { isOk() }
            jsonPath("$.siblingClaimStatus") { value("LINKED") }
            jsonPath("$.siblings[0].childName") { value("Irmã Dois") }
        }
    }

    @Test
    fun `a sibling can't repeat a child of the same form, and nothing is booked`() {
        val editionId = createEdition(mapOf("siblingDiscountPercent" to 10))
        val email = "fd-rep-${System.nanoTime()}@test.com"
        fun signUp(siblingNif: String, siblingName: String, siblingBirth: String) =
            mockMvc.post("/api/v1/ferias-desportivas/enrollments") {
                contentType = MediaType.APPLICATION_JSON
                header(ParentVerificationTokenService.HEADER, tokenService.issue(email))
                content = objectMapper.writeValueAsString(
                    mapOf(
                        "editionId" to editionId, "parentName" to "Rep Parent", "parentEmail" to email,
                        "childName" to "Irmão Um", "childBirthDate" to "2015-03-10", "healthDeclaration" to true,
                        "childNif" to "123456789", "selectedDays" to listOf("2027-07-06"),
                        "siblings" to listOf(
                            mapOf(
                                "childName" to siblingName, "childBirthDate" to siblingBirth,
                                "childNif" to siblingNif, "selectedDays" to listOf("2027-07-07"),
                            ),
                        ),
                    ),
                )
            }

        signUp("123456789", "Irmã Dois", "2017-05-05").andExpect {
            status { isBadRequest() }
            jsonPath("$.detail") { value(org.hamcrest.Matchers.containsString("tem de ser diferente")) }
        }
        signUp("234567899", "irmão  um", "2015-03-10").andExpect { status { isBadRequest() } }

        mockMvc.get("/api/v1/admin/ferias-desportivas/editions/$editionId/enrollments")
            .andExpect { jsonPath("$.length()") { value(0) } }
    }
}
