package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import java.time.LocalDate
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.post
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Athlete
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.ParentRepository

class AthleteMatchControllerIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc
    @Autowired private lateinit var objectMapper: ObjectMapper
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var parentRepository: ParentRepository

    private fun seedAthlete(name: String, birthDate: LocalDate, cc: String? = null): Athlete {
        val parent = parentRepository.saveAndFlush(
            Parent(name = "P", email = "match-ctl-${System.nanoTime()}@test.com", relation = ParentRelation.PAI),
        )
        val a = Athlete(name = name, birthDate = birthDate, gender = Gender.M, parent = parent)
        a.cc = cc
        return athleteRepository.saveAndFlush(a)
    }

    private fun matchBody(name: String, birthDate: String, cc: String? = null): String {
        val ccField = if (cc != null) """, "cc": "$cc"""" else ""
        return """{"name": "$name", "birthDate": "$birthDate"$ccField}"""
    }

    @Test
    fun `a CC alone, without the child's birth date, reveals nothing`() {
        seedAthlete("Rui Probe${System.nanoTime()}", LocalDate.of(2015, 4, 4), cc = "777888999EE5")

        mockMvc.post("/api/v1/enrollments/athletes/match") {
            contentType = MediaType.APPLICATION_JSON
            content = matchBody(name = "Someone Else", birthDate = "2001-01-01", cc = "777888999EE5")
        }.andExpect {
            status { isOk() }
            jsonPath("$.tier") { value("NONE") }
        }
    }

    @Test
    fun `confident match returns tier and opaque id without leaking identity`() {
        val existing = seedAthlete("Rui Match${System.nanoTime()}", LocalDate.of(2015, 4, 4), cc = "444555666DD4")

        mockMvc.post("/api/v1/enrollments/athletes/match") {
            contentType = MediaType.APPLICATION_JSON
            content = matchBody(name = "Someone Else", birthDate = "2015-04-04", cc = "44455566 6dd4")
        }.andExpect {
            status { isOk() }
            jsonPath("$.tier") { value("CONFIDENT") }
            // The public endpoint never reveals the matched record's id (it would be a NIF/CC → id oracle).
            jsonPath("$.athleteId") { doesNotExist() }
            jsonPath("$.hasPriorEnrollment") { value(false) }
            jsonPath("$.alreadyEnrolledThisSeason") { value(false) }
            // No identity fields leaked.
            jsonPath("$.name") { doesNotExist() }
            jsonPath("$.cc") { doesNotExist() }
            jsonPath("$.birthDate") { doesNotExist() }
        }
    }

    @Test
    fun `a NIF with the child's birth date matches without a name`() {
        val existing = seedAthlete("Rui Nif${System.nanoTime()}", LocalDate.of(2016, 5, 5))
        existing.nif = "245781236"
        athleteRepository.saveAndFlush(existing)

        mockMvc.post("/api/v1/enrollments/athletes/match") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"birthDate": "2016-05-05", "nif": "245781236"}"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.tier") { value("CONFIDENT") }
        }
        mockMvc.post("/api/v1/enrollments/athletes/match") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"birthDate": "2016-05-06", "nif": "245781236"}"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.tier") { value("NONE") }
        }
    }

    @Test
    fun `unknown athlete returns NONE`() {
        mockMvc.post("/api/v1/enrollments/athletes/match") {
            contentType = MediaType.APPLICATION_JSON
            content = matchBody(name = "Nobody Here${System.nanoTime()}", birthDate = "2003-03-03")
        }.andExpect {
            status { isOk() }
            jsonPath("$.tier") { value("NONE") }
            jsonPath("$.athleteId") { doesNotExist() }
        }
    }

    @Test
    fun `same full name and birth date is surfaced, ignoring case and accents`() {
        val tag = System.nanoTime()
        val dob = LocalDate.of(2015, 6, 6)
        seedAthlete("Inês Maria Sousa $tag", dob)

        mockMvc.post("/api/v1/enrollments/athletes/match") {
            contentType = MediaType.APPLICATION_JSON
            content = matchBody(name = "  ines  maria SOUSA $tag ", birthDate = dob.toString())
        }.andExpect {
            status { isOk() }
            jsonPath("$.tier") { value("CONFIDENT") }
            jsonPath("$.athleteId") { doesNotExist() }
            jsonPath("$.name") { doesNotExist() }
        }
    }

    @Test
    fun `first and last name with another middle name, or another birth date, is not surfaced`() {
        val tag = System.nanoTime()
        val dob = LocalDate.of(2015, 7, 7)
        seedAthlete("Rita Ana Lopes $tag", dob)

        mockMvc.post("/api/v1/enrollments/athletes/match") {
            contentType = MediaType.APPLICATION_JSON
            content = matchBody(name = "Rita Joana Lopes $tag", birthDate = dob.toString())
        }.andExpect {
            status { isOk() }
            jsonPath("$.tier") { value("NONE") }
        }
        mockMvc.post("/api/v1/enrollments/athletes/match") {
            contentType = MediaType.APPLICATION_JSON
            content = matchBody(name = "Rita Ana Lopes $tag", birthDate = "2015-07-08")
        }.andExpect {
            status { isOk() }
            jsonPath("$.tier") { value("NONE") }
        }
    }

    @Test
    fun `missing birth date returns 400`() {
        mockMvc.post("/api/v1/enrollments/athletes/match") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"name": "Rui", "nif": "123456789"}"""
        }.andExpect {
            status { isBadRequest() }
        }
    }
}
