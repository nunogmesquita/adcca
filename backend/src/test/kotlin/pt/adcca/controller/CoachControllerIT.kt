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
import pt.adcca.model.Activity
import pt.adcca.model.Coach
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.FinancialEntryRepository
import pt.adcca.service.CoachPaymentService

class CoachControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var coachRepository: CoachRepository

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Autowired
    private lateinit var activityRepository: ActivityRepository

    @Autowired
    private lateinit var coachPaymentService: CoachPaymentService

    @Autowired
    private lateinit var financialEntryRepository: FinancialEntryRepository

    @Test
    fun `Should list coaches`() {
        coachRepository.save(Coach(name = "IT List", sports = listOf("Futsal")))

        mockMvc.get("/api/v1/admin/coaches")
            .andExpect {
                status { isOk() }
                jsonPath("$") { isArray() }
                jsonPath("$[?(@.name == 'IT List')]") { exists() }
            }
    }

    @Test
    fun `Should create a coach`() {
        val body = mapOf(
            "fullName" to "IT New", "gender" to "M",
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
            jsonPath("$.name") { value("IT New") }
            jsonPath("$.birthDate") { value("1988-03-15") }
            jsonPath("$.sports[0]") { value("Voleibol") }
            jsonPath("$.phone") { value("912111222") }
        }
    }

    @Test
    fun `Should store the IBAN without spaces and refuse an invalid one`() {
        val body = mapOf("fullName" to "IT Iban", "gender" to "M", "iban" to "pt50 0002 0123 1234 5678 9015 4")

        mockMvc.post("/api/v1/admin/coaches") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.iban") { value("PT50000201231234567890154") }
        }

        mockMvc.post("/api/v1/admin/coaches") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body + ("iban" to "PT50000201231234567890155"))
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `Should refuse a staff member without roles or with a role staff cannot hold`() {
        for (roles in listOf(emptyList(), listOf(mapOf("function" to "ANALISTA")))) {
            mockMvc.post("/api/v1/admin/coaches") {
                contentType = MediaType.APPLICATION_JSON
                content = objectMapper.writeValueAsString(
                    mapOf("fullName" to "Sem Funcao", "gender" to "M", "kind" to "STAFF", "staffRoles" to roles),
                )
            }.andExpect { status { isBadRequest() } }
        }
    }

    @Test
    fun `Should create a staff member from a full name and keep no licence data`() {
        val body = mapOf(
            "fullName" to "Maria Inês da Silva", "gender" to "M",
            "kind" to "STAFF",
            "staffRoles" to listOf(mapOf("function" to "DELEGADO"), mapOf("function" to "OUTRO", "label" to "Scout")),
            "sports" to listOf("Futsal"),
            "tptdNumber" to "TPTD-1234",
            "tptdGrade" to "GRAU_II",
            "uefaGrade" to "B",
        )

        mockMvc.post("/api/v1/admin/coaches") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.fullName") { value("Maria Inês da Silva") }
            jsonPath("$.name") { value("Maria Silva") }
            jsonPath("$.kind") { value("STAFF") }
            jsonPath("$.staffRoles[0].function") { value("DELEGADO") }
            jsonPath("$.staffRoles[1].label") { value("Scout") }
            jsonPath("$.accountStatus") { value("NO_ACCOUNT") }
            jsonPath("$.tptdNumber") { doesNotExist() }
            jsonPath("$.tptdGrade") { doesNotExist() }
            jsonPath("$.uefaGrade") { doesNotExist() }
        }
    }

    @Test
    fun `Should refuse a second coach with the same email in another case`() {
        val email = "dup-${System.nanoTime()}@adcca.pt"
        coachRepository.save(Coach(name = "Primeiro", email = email))

        mockMvc.post("/api/v1/admin/coaches") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("fullName" to "Segundo", "gender" to "M", "email" to email.uppercase()))
        }.andExpect {
            status { isConflict() }
        }
    }

    @Test
    fun `Should fill the full name of a coach saved with only a name`() {
        val saved = coachRepository.save(Coach(name = "Rita Costa Pereira"))

        mockMvc.get("/api/v1/admin/coaches/${saved.id}").andExpect {
            status { isOk() }
            jsonPath("$.fullName") { value("Rita Costa Pereira") }
            jsonPath("$.name") { value("Rita Pereira") }
        }
    }

    @Test
    fun `Should return 400 when creating coach without name`() {
        mockMvc.post("/api/v1/admin/coaches") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("fullName" to ""))
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should return 400 when creating a coach without gender, and keep the gender on an update that leaves it out`() {
        mockMvc.post("/api/v1/admin/coaches") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("fullName" to "Sem Genero"))
        }.andExpect {
            status { isBadRequest() }
            jsonPath("$.detail") { value("Género é obrigatório") }
        }
        val id = objectMapper.readTree(
            mockMvc.post("/api/v1/admin/coaches") {
                contentType = MediaType.APPLICATION_JSON
                content = objectMapper.writeValueAsString(mapOf("fullName" to "Ana Treinadora", "gender" to "F"))
            }.andExpect {
                status { isCreated() }
                jsonPath("$.gender") { value("F") }
            }.andReturn().response.contentAsString,
        )["id"].asText()
        mockMvc.put("/api/v1/admin/coaches/$id") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("fullName" to "Ana Treinadora"))
        }.andExpect {
            status { isOk() }
            jsonPath("$.gender") { value("F") }
        }
    }

    @Test
    fun `Should return coach by ID`() {
        val coach = coachRepository.save(Coach(
            name = "IT Detail",
            sports = listOf("Xadrez"),
            phone = "913222333",
            email = "it-detail-coach@adcca.pt",
            nif = "111222333",
        ))

        mockMvc.get("/api/v1/admin/coaches/${coach.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.id") { value(coach.id.toString()) }
                jsonPath("$.name") { value("IT Detail") }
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
            name = "IT Before",
            sports = listOf("Futsal"),
        ))
        val body = mapOf(
            "fullName" to "IT After",
            "sports" to listOf("Futsal", "Voleibol"),
            "phone" to "914333444",
            "email" to "updated@adcca.pt",
        )

        mockMvc.put("/api/v1/admin/coaches/${coach.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isOk() }
            jsonPath("$.name") { value("IT After") }
            jsonPath("$.sports.length()") { value(2) }
            jsonPath("$.phone") { value("914333444") }
            jsonPath("$.email") { value("updated@adcca.pt") }
        }
    }

    @Test
    fun `Should return 404 when updating non-existent coach`() {
        mockMvc.put("/api/v1/admin/coaches/00000000-0000-0000-0000-000000000000") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("fullName" to "Ghost"))
        }.andExpect {
            status { isNotFound() }
        }
    }

    @Test
    fun `Should delete a coach`() {
        val coach = coachRepository.save(Coach(name = "IT Delete", sports = emptyList()))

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

    private fun createCoachWithEmail(name: String = "Rita Costa", kind: String = "COACH"): String {
        val response = mockMvc.post("/api/v1/admin/coaches") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(
                mapOf(
                    "fullName" to name, "gender" to "M",
                    "kind" to kind,
                    "email" to "acct-${System.nanoTime()}@adcca.pt",
                    "staffRoles" to listOf(mapOf("function" to "DELEGADO")),
                ),
            )
        }.andReturn().response.contentAsString
        return objectMapper.readTree(response).get("id").asText()
    }

    @Test
    fun `Should invite a coach, then deactivate and reactivate the login`() {
        val id = createCoachWithEmail()

        mockMvc.post("/api/v1/admin/coaches/$id/invite").andExpect {
            status { isOk() }
            jsonPath("$.hasAccount") { value(true) }
            jsonPath("$.accountStatus") { value("INVITED") }
        }
        mockMvc.post("/api/v1/admin/coaches/$id/deactivate").andExpect {
            status { isOk() }
            jsonPath("$.active") { value(false) }
            jsonPath("$.accountStatus") { value("INACTIVE") }
        }
        mockMvc.post("/api/v1/admin/coaches/$id/reactivate").andExpect {
            status { isOk() }
            jsonPath("$.active") { value(true) }
            jsonPath("$.accountStatus") { value("INVITED") }
        }
    }

    @Test
    fun `Should keep the old create-account and disable-account routes working`() {
        val id = createCoachWithEmail()

        mockMvc.post("/api/v1/admin/coaches/$id/create-account").andExpect {
            status { isOk() }
            jsonPath("$.hasAccount") { value(true) }
        }
        mockMvc.post("/api/v1/admin/coaches/$id/disable-account").andExpect {
            status { isOk() }
            jsonPath("$.active") { value(false) }
        }
    }

    @Test
    fun `Should refuse to invite staff or a coach with only one name`() {
        val staff = createCoachWithEmail(kind = "STAFF")
        val oneName = createCoachWithEmail(name = "Bruno")

        mockMvc.post("/api/v1/admin/coaches/$staff/invite").andExpect { status { isBadRequest() } }
        mockMvc.post("/api/v1/admin/coaches/$oneName/invite").andExpect {
            status { isBadRequest() }
            jsonPath("$.detail") { value("Indique o nome próprio e o apelido do treinador antes de o convidar") }
        }
    }

    @Test
    fun `Should refuse to delete a coach who runs an activity and say to deactivate instead`() {
        val id = createCoachWithEmail()
        val coach = coachRepository.findById(java.util.UUID.fromString(id)).get()
        activityRepository.save(
            Activity(
                sport = "Futsal",
                level = "INICIADOS",
                season = "2026/2027",
                price = java.math.BigDecimal("30.00"),
                location = "Pavilhão",
                program = "Regular",
            ).apply { this.coach = coach },
        )

        mockMvc.delete("/api/v1/admin/coaches/$id").andExpect {
            status { isConflict() }
            jsonPath("$.detail") { value(org.hamcrest.Matchers.containsString("desative-o")) }
        }
        mockMvc.get("/api/v1/admin/coaches/$id").andExpect { status { isOk() } }
    }

    @Test
    fun `Should delete a coach who is paid and keep their payments readable in finance`() {
        val coach = coachRepository.save(Coach(name = "Rui Costa", monthlyPayment = java.math.BigDecimal("100.00")))
        coachPaymentService.syncMonthlyTemplate(coach)
        coachPaymentService.create(
            coach.id!!, "Prémio", java.math.BigDecimal("50.00"), java.time.LocalDate.now().minusMonths(1), false, null,
        )

        mockMvc.delete("/api/v1/admin/coaches/${coach.id}").andExpect { status { isNoContent() } }

        val entries = financialEntryRepository.findAll()
        org.junit.jupiter.api.Assertions.assertEquals(2, entries.size)
        entries.forEach {
            org.junit.jupiter.api.Assertions.assertTrue(it.description.contains("Rui Costa, treinador removido"), it.description)
        }
        val template = entries.single { it.isRecurring }
        org.junit.jupiter.api.Assertions.assertEquals(java.time.LocalDate.now(), template.recurrenceEnd)
    }
}
