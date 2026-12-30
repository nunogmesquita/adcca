package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.post
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Parent
import pt.adcca.model.ParentChangeActor
import pt.adcca.model.ParentChangeLog
import pt.adcca.model.Season
import pt.adcca.model.enums.IdDocumentType
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.ParentChangeLogRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository

/** An admin's new enrolment that gives the email of a guardian already on file, for a second child. */
class AdminEnrollmentGuardianIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc
    @Autowired private lateinit var objectMapper: ObjectMapper
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var changeLogRepository: ParentChangeLogRepository

    private lateinit var onFile: Parent

    @BeforeEach
    fun setup() {
        seasonRepository.save(Season(name = "2026/2027", isActive = true))
        activityRepository.save(
            Activity(
                sport = "Futsal",
                level = "PETIZES",
                season = "2026/2027",
                price = BigDecimal("30.00"),
                location = "Pavilhão",
                birthYears = (2005..2020).toList(),
                program = "Regular",
            ),
        )
        onFile = parentRepository.save(
            Parent(
                name = "Marta Costa",
                email = "marta@example.com",
                phone = "912345678",
                nif = "501442600",
                cc = "P4821937",
                idDocumentType = IdDocumentType.PASSPORT,
                ccValidity = LocalDate.of(2031, 5, 20),
                relation = ParentRelation.MAE,
                whatsAppConsent = true,
            ),
        )
    }

    @Test
    fun `what the form leaves blank stays as it is on file`() {
        enroll()

        val guardian = guardian()
        assertEquals("501442600", guardian.nif)
        assertEquals("P4821937", guardian.cc)
        assertEquals(IdDocumentType.PASSPORT, guardian.idDocumentType)
        assertEquals(LocalDate.of(2031, 5, 20), guardian.ccValidity)
        assertTrue(guardian.whatsAppConsent)
        assertTrue(history().isEmpty())
    }

    @Test
    fun `what the form fills in replaces it, and the family's history says so`() {
        enroll("phone" to "919876543", "nif" to "999888773")

        assertEquals("919876543", guardian().phone)
        assertEquals("999888773", guardian().nif)
        val change = history().single()
        assertEquals(ParentChangeActor.ADMIN, change.actor)
        assertNotNull(change.seenAt)
        assertEquals(
            listOf("phone: 912345678 -> 919876543", "nif: 501442600 -> 999888773"),
            change.changes.map { "${it.field}: ${it.from} -> ${it.to}" },
        )
    }

    @Test
    fun `an archived guardian comes back with what was on file`() {
        parentRepository.save(onFile.apply { deletedAt = Instant.now() })

        enroll()

        assertNull(guardian().deletedAt)
        assertEquals("501442600", guardian().nif)
    }

    private fun guardian(): Parent = parentRepository.findByEmailIncludingDeleted("marta@example.com").get()

    private fun history(): List<ParentChangeLog> = changeLogRepository.findAll().filter { it.parentId == onFile.id }

    /** Enrols a new athlete the way the admin's form does; [typed] adds to what it always asks of the guardian. */
    private fun enroll(vararg typed: Pair<String, String>) {
        val guardian = mapOf(
            "name" to "Marta Costa",
            "email" to "Marta@Example.com",
            "phone" to "912345678",
            "relation" to "MAE",
            "idDocumentType" to "CITIZEN_CARD",
            "whatsAppConsent" to false,
        ) + typed
        val request = mapOf(
            "athlete" to mapOf(
                "name" to "Leonor Costa",
                "birthDate" to "2016-05-20",
                "gender" to "F",
                "isCaldinhasStudent" to false,
            ),
            "parent" to guardian,
            "selections" to listOf(mapOf("sport" to "Futsal", "level" to "PETIZES")),
            "isCoachChild" to false,
        )
        mockMvc.post("/api/v1/admin/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(request)
        }.andExpect { status { isCreated() } }
    }
}
