package pt.adcca.controller

import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.put
import org.springframework.test.web.servlet.setup.DefaultMockMvcBuilder
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.web.context.WebApplicationContext
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Athlete
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.service.PhysicalConsent

/** The admin records the physical monitoring declaration when it came on paper. */
class PhysicalConsentIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository

    private lateinit var mvc: MockMvc
    private lateinit var athlete: Athlete

    private val admin = jwt().authorities(SimpleGrantedAuthority("ROLE_ADMIN"))
    private val coach = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        val parent = parentRepository.save(
            Parent(name = "Pai", email = "consent-${System.nanoTime()}@x.pt", relation = ParentRelation.PAI, nif = "999999990", address = "Rua"),
        )
        athlete = athleteRepository.save(
            Athlete(name = "Atleta", birthDate = LocalDate.of(2013, 3, 1), gender = Gender.M, parent = parent),
        )
    }

    private fun enrolled(physical: Boolean?) = submissionRepository.save(
        EnrollmentSubmission(
            athlete = athlete,
            parent = athlete.parent,
            season = "2026/2027",
            consentCancel = true,
            consentData = true,
            consentPhysical = physical,
        ),
    )

    private fun set(granted: String) = mvc.put("/api/v1/admin/athletes/${athlete.id}/physical-consent") {
        with(admin)
        contentType = MediaType.APPLICATION_JSON
        content = """{"granted":$granted}"""
    }

    @Test
    fun `the athlete detail says whether the club may record physical data`() {
        enrolled(null)
        mvc.get("/api/v1/admin/athletes/${athlete.id}") { with(admin) }
            .andExpect { jsonPath("$.physicalConsent") { value(false) } }
        enrolled(true)
        mvc.get("/api/v1/admin/athletes/${athlete.id}") { with(admin) }
            .andExpect { jsonPath("$.physicalConsent") { value(true) } }
    }

    @Test
    fun `the admin records and withdraws it on the latest enrollment`() {
        enrolled(null)
        set("true").andExpect {
            status { isOk() }
            jsonPath("$.physicalConsent") { value(true) }
        }
        set("false").andExpect { jsonPath("$.physicalConsent") { value(false) } }
        val latest = submissionRepository.findByAthleteId(athlete.id!!).single()
        assertEquals(false, latest.consentPhysical)
        assertEquals(PhysicalConsent.WORDING, latest.consentPhysicalWording)
        assertEquals("admin", latest.consentPhysicalBy)
        assertNotNull(latest.consentPhysicalAt)
    }

    @Test
    fun `an athlete without an enrollment, a missing answer and a coach are refused`() {
        set("true").andExpect { status { isBadRequest() } }
        enrolled(null)
        mvc.put("/api/v1/admin/athletes/${athlete.id}/physical-consent") {
            with(admin)
            contentType = MediaType.APPLICATION_JSON
            content = "{}"
        }.andExpect { status { isBadRequest() } }
        mvc.put("/api/v1/admin/athletes/${athlete.id}/physical-consent") {
            with(coach)
            contentType = MediaType.APPLICATION_JSON
            content = """{"granted":true}"""
        }.andExpect { status { isForbidden() } }
    }
}
