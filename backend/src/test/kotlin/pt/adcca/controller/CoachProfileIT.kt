package pt.adcca.controller

import java.util.UUID
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import org.springframework.test.web.servlet.setup.DefaultMockMvcBuilder
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.web.context.WebApplicationContext
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Coach
import pt.adcca.model.Document
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.model.Activity
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.DocumentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamRepository

/** The signed-in coach's own profile, over HTTP: first look, editing, finishing, documents. */
class CoachProfileIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext

    @Autowired private lateinit var coachRepository: CoachRepository

    @Autowired private lateinit var documentRepository: DocumentRepository

    @Autowired private lateinit var seasonRepository: SeasonRepository

    @Autowired private lateinit var activityRepository: ActivityRepository

    @Autowired private lateinit var teamRepository: TeamRepository

    private lateinit var mvc: MockMvc
    private lateinit var coach: Coach

    // With Cognito off in tests, the coach is the first one with a cognito sub.
    private val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        coachRepository.findAll().forEach {
            it.cognitoSub = null
            coachRepository.save(it)
        }
        coach = coachRepository.save(
            Coach(name = "Rita Costa", email = "rita-profile@adcca.pt").apply {
                cognitoSub = "profile-coach-sub"
                monthlyPayment = java.math.BigDecimal("450.00")
            },
        )
    }

    private val body = """
        {"fullName":"Rita da Costa","birthDate":"1990-05-01","phone":"912345678",
         "nif":"123456789","sports":["Futsal"],"tptdNumber":"TPTD-1","tptdGrade":"GRAU_III",
         "uefaGrade":"B","tptdValidity":"2030-06-30","address":"Rua A, 1","postalCode":"4000-123",
         "city":"Porto","profession":"Professora"%s}
    """.trimIndent()

    @Test
    fun `the first look shows a profile with what is missing and no pay or account fields`() {
        mvc.get("/api/v1/coach/me") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.fullName") { value("Rita Costa") }
            jsonPath("$.email") { value("rita-profile@adcca.pt") }
            jsonPath("$.profileComplete") { value(false) }
            jsonPath("$.missingFields[0]") { value("phone") }
            jsonPath("$.monthlyPayment") { doesNotExist() }
            jsonPath("$.accountStatus") { doesNotExist() }
        }
        check(coachRepository.findById(coach.id!!).get().activatedAt != null)
    }

    @Test
    fun `the profile names the sports of the teams the coach has this season`() {
        seasonRepository.saveAndFlush(Season(name = "2026/2027").apply { isActive = true })
        listOf("Voleibol" to "Infantis", "Xadrez" to "Iniciação", "Voleibol" to "Minis A").forEach { (sport, level) ->
            val activity = activityRepository.save(
                Activity(
                    sport = sport,
                    level = level,
                    season = "2026/2027",
                    price = java.math.BigDecimal("30.00"),
                    location = "Pavilhão",
                ),
            )
            teamRepository.save(Team(name = level, activity = activity).apply { coaches.add(coach) })
        }
        mvc.get("/api/v1/coach/me") { with(coachJwt) }.andExpect {
            jsonPath("$.teamSports.length()") { value(2) }
            jsonPath("$.teamSports[0]") { value("Voleibol") }
            jsonPath("$.teamSports[1]") { value("Xadrez") }
        }
    }

    @Test
    fun `a coach edits their profile, then finishes the welcome steps`() {
        mvc.put("/api/v1/coach/me") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = body.format("")
        }.andExpect {
            status { isOk() }
            jsonPath("$.fullName") { value("Rita da Costa") }
            jsonPath("$.tptdNumber") { value("TPTD-1") }
            jsonPath("$.tptdValidity") { value("2030-06-30") }
            jsonPath("$.postalCode") { value("4000-123") }
            jsonPath("$.profession") { value("Professora") }
            jsonPath("$.uefaGrade") { value("B") }
            jsonPath("$.profileComplete") { value(false) }
            jsonPath("$.missingFields.length()") { value(0) }
        }
        mvc.put("/api/v1/coach/me") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = body.format(""","complete":true""")
        }.andExpect {
            status { isOk() }
            jsonPath("$.profileComplete") { value(true) }
        }

        val saved = coachRepository.findById(coach.id!!).get()
        check(saved.fullName == "Rita da Costa")
        check(saved.name == "Rita Costa")
        check(saved.email == "rita-profile@adcca.pt")
        check(saved.monthlyPayment == java.math.BigDecimal("450.00"))
    }

    @Test
    fun `finishing without a phone is refused and says what is missing`() {
        mvc.put("/api/v1/coach/me") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"fullName":"Rita Costa","complete":true}"""
        }.andExpect {
            status { isBadRequest() }
            jsonPath("$.detail") { value("Faltam dados para concluir o perfil: phone, birthDate") }
        }
    }

    @Test
    fun `invalid input is rejected`() {
        mvc.put("/api/v1/coach/me") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"fullName":"","phone":"123","sports":["Quidditch"]}"""
        }.andExpect { status { isBadRequest() } }
        mvc.put("/api/v1/coach/me") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = body.format("").replace("\"Futsal\"", "\"Quidditch\"")
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `an upload cannot be for an entity or document type a coach does not own`() {
        mvc.post("/api/v1/coach/me/documents/upload-url") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"docType":"NEWS_IMAGE","fileName":"x.png","contentType":"image/png","fileSize":10}"""
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a coach cannot confirm somebody else's document`() {
        val foreign = documentRepository.save(
            Document(
                entityType = EntityType.ATHLETE,
                entityId = UUID.randomUUID(),
                docType = DocumentType.PHOTO,
                fileName = "x.jpg",
                contentType = "image/jpeg",
                s3Key = "documents/ATHLETE/x/PHOTO/y.jpg",
            ),
        )

        mvc.post("/api/v1/coach/me/documents/${foreign.id}/confirm") { with(coachJwt) }
            .andExpect { status { isForbidden() } }
    }

    @Test
    fun `anonymous callers are refused`() {
        mvc.get("/api/v1/coach/me").andExpect { status { isUnauthorized() } }
    }
}
