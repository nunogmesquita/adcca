package pt.adcca.controller

import java.time.LocalDate
import java.util.UUID
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.setup.DefaultMockMvcBuilder
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.web.context.WebApplicationContext
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Athlete
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.ParentRepository

/** The admin asks a parent for a photo of the child's new CC. */
class CcRenewalControllerIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc
    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository

    private fun athlete(ccValidity: LocalDate?): Athlete {
        val parent = parentRepository.save(
            Parent(name = "Maria", email = "cc-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
        )
        return athleteRepository.save(
            Athlete(name = "Rui", birthDate = LocalDate.of(2015, 4, 2), gender = Gender.M, parent = parent)
                .apply { this.ccValidity = ccValidity },
        )
    }

    private fun url(id: UUID) = "/api/v1/admin/athletes/$id/cc-renewal-request"

    @Test
    fun `asking records when it was asked`() {
        val athlete = athlete(ccValidity = LocalDate.of(2026, 12, 20))

        mockMvc.post(url(athlete.id!!)).andExpect {
            status { isOk() }
            jsonPath("$.requestedAt") { exists() }
            jsonPath("$.emailSent") { isBoolean() }
        }

        assertThat(athleteRepository.findById(athlete.id!!).orElseThrow().ccRenewalRequestedAt).isNotNull()
    }

    @Test
    fun `an athlete with no CC validity on file cannot be asked`() {
        val athlete = athlete(ccValidity = null)

        mockMvc.post(url(athlete.id!!)).andExpect { status { isBadRequest() } }

        assertThat(athleteRepository.findById(athlete.id!!).orElseThrow().ccRenewalRequestedAt).isNull()
    }

    @Test
    fun `an unknown athlete is not found`() {
        mockMvc.post(url(UUID.randomUUID())).andExpect { status { isNotFound() } }
    }

    @Test
    fun `a coach cannot ask`() {
        val athlete = athlete(ccValidity = LocalDate.of(2026, 12, 20))
        val mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()

        mvc.post(url(athlete.id!!)) {
            with(jwt().authorities(SimpleGrantedAuthority("ROLE_COACH")))
        }.andExpect { status { isForbidden() } }

        assertThat(athleteRepository.findById(athlete.id!!).orElseThrow().ccRenewalRequestedAt).isNull()
    }
}
