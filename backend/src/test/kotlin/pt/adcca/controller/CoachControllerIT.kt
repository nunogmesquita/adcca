package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Coach
import pt.adcca.repository.CoachRepository

class CoachControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var coachRepository: CoachRepository

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Test
    fun `Should list coaches`() {
        coachRepository.save(Coach(name = "IT Coach List", sports = listOf("Futsal")))

        mockMvc.get("/api/v1/admin/coaches")
            .andExpect {
                status { isOk() }
                jsonPath("$") { isArray() }
                jsonPath("$[?(@.name == 'IT Coach List')]") { exists() }
            }
    }

    @Test
    fun `Should create a coach`() {
        val body = mapOf(
            "name" to "IT New Coach",
            "birthDate" to "1988-03-15",
            "sports" to listOf("Voleibol"),
            "phone" to "912111222",
            "email" to "it-coach-${System.nanoTime()}@adcca.pt",
        )

        mockMvc.post("/api/v1/admin/coaches") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.id") { exists() }
            jsonPath("$.name") { value("IT New Coach") }
            jsonPath("$.birthDate") { value("1988-03-15") }
            jsonPath("$.sports[0]") { value("Voleibol") }
            jsonPath("$.phone") { value("912111222") }
        }
    }

    @Test
    fun `Should create a staff member from name parts with licence data`() {
        val body = mapOf(
            "givenName" to "Maria Inês",
            "familyName" to "da Silva",
            "kind" to "STAFF",
            "licenseNumber" to "TPTD-1234",
            "licenseLevel" to "GRAU_II",
            "licenseValidUntil" to "2027-06-30",
        )

        mockMvc.post("/api/v1/admin/coaches") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.name") { value("Maria Inês da Silva") }
            jsonPath("$.givenName") { value("Maria Inês") }
            jsonPath("$.familyName") { value("da Silva") }
            jsonPath("$.kind") { value("STAFF") }
            jsonPath("$.accountStatus") { value("NO_ACCOUNT") }
            jsonPath("$.licenseLevel") { value("GRAU_II") }
            jsonPath("$.licenseValidUntil") { value("2027-06-30") }
        }
    }

    @Test
    fun `Should refuse a second coach with the same email in another case`() {
        val email = "dup-${System.nanoTime()}@adcca.pt"
        coachRepository.save(Coach(name = "Primeiro", email = email))

        mockMvc.post("/api/v1/admin/coaches") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("name" to "Segundo", "email" to email.uppercase()))
        }.andExpect {
            status { isConflict() }
        }
    }

    @Test
    fun `Should split the names of a coach saved with only a whole name`() {
        val saved = coachRepository.save(Coach(name = "Rita Costa Pereira"))

        mockMvc.get("/api/v1/admin/coaches/${saved.id}").andExpect {
            status { isOk() }
            jsonPath("$.givenName") { value("Rita") }
            jsonPath("$.familyName") { value("Costa Pereira") }
        }
    }

    @Test
    fun `Should return 400 when creating coach without name`() {
        mockMvc.post("/api/v1/admin/coaches") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("name" to ""))
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should return coach by ID`() {
        val coach = coachRepository.save(Coach(
            name = "IT Coach Detail",
            sports = listOf("Xadrez"),
            phone = "913222333",
            email = "it-detail-coach@adcca.pt",
            nif = "111222333",
        ))

        mockMvc.get("/api/v1/admin/coaches/${coach.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.id") { value(coach.id.toString()) }
                jsonPath("$.name") { value("IT Coach Detail") }
                jsonPath("$.sports[0]") { value("Xadrez") }
                jsonPath("$.phone") { value("913222333") }
                jsonPath("$.nif") { value("111222333") }
            }
    }

    @Test
    fun `Should return 404 for unknown coach ID`() {
        mockMvc.get("/api/v1/admin/coaches/00000000-0000-0000-0000-000000000000")
            .andExpect {
                status { isNotFound() }
            }
    }

    @Test
    fun `Should update a coach`() {
        val coach = coachRepository.save(Coach(
            name = "IT Coach Before",
            sports = listOf("Futsal"),
        ))
        val body = mapOf(
            "name" to "IT Coach After",
            "sports" to listOf("Futsal", "Voleibol"),
            "phone" to "914333444",
            "email" to "updated@adcca.pt",
        )

        mockMvc.put("/api/v1/admin/coaches/${coach.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isOk() }
            jsonPath("$.name") { value("IT Coach After") }
            jsonPath("$.sports.length()") { value(2) }
            jsonPath("$.phone") { value("914333444") }
            jsonPath("$.email") { value("updated@adcca.pt") }
        }
    }

    @Test
    fun `Should return 404 when updating non-existent coach`() {
        mockMvc.put("/api/v1/admin/coaches/00000000-0000-0000-0000-000000000000") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("name" to "Ghost"))
        }.andExpect {
            status { isNotFound() }
        }
    }

    @Test
    fun `Should delete a coach`() {
        val coach = coachRepository.save(Coach(name = "IT Coach Delete", sports = emptyList()))

        mockMvc.delete("/api/v1/admin/coaches/${coach.id}")
            .andExpect {
                status { isNoContent() }
            }

        mockMvc.get("/api/v1/admin/coaches/${coach.id}")
            .andExpect {
                status { isNotFound() }
            }
    }

    @Test
    fun `Should return 404 when deleting non-existent coach`() {
        mockMvc.delete("/api/v1/admin/coaches/00000000-0000-0000-0000-000000000000")
            .andExpect {
                status { isNotFound() }
            }
    }
}
