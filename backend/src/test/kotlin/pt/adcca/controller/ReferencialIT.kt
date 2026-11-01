package pt.adcca.controller

import org.hamcrest.Matchers.contains
import org.hamcrest.Matchers.containsInAnyOrder
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.setup.DefaultMockMvcBuilder
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.web.context.WebApplicationContext
import pt.adcca.IntegrationTestBase

/** The vocabulary as the coaching course's slides give it. */
class ReferencialIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext

    private lateinit var mvc: MockMvc
    private val coach = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))
    private val url = "/api/v1/coach/referencial"

    @BeforeEach
    fun setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
    }

    private fun fundamentosOf(principle: String) = "$.principles[?(@.code=='$principle')].fundamentos[*]"

    @Test
    fun `it holds the six principles, 24 fundamentos and the actions`() {
        mvc.get(url) { with(coach) }.andExpect {
            status { isOk() }
            jsonPath("$.moments.length()") { value(7) }
            jsonPath("$.principles[*].name") {
                value(
                    contains(
                        "Progressão",
                        "Cobertura ofensiva",
                        "Mobilidade no espaço",
                        "Contenção",
                        "Cobertura defensiva",
                        "Equilíbrio no espaço",
                    ),
                )
            }
            jsonPath("$.fundamentos.length()") { value(24) }
            jsonPath("$.fundamentos[?(@.side=='OFFENSIVE')].code") { isArray() }
            jsonPath("$.actions[?(@.grouping=='INDIVIDUAL_OFFENSIVE')].name") { isArray() }
        }
    }

    @Test
    fun `a fundamento can serve more than one principle, as on the slides`() {
        mvc.get(url) { with(coach) }.andExpect {
            jsonPath(fundamentosOf("COBERTURA_OFENSIVA")) {
                value(containsInAnyOrder("OF_TEMPORIZACAO", "OF_JOGAR_SEM_BOLA", "OF_ESPACO_SEM_BOLA", "OF_OPCAO_PASSE"))
            }
            jsonPath(fundamentosOf("MOBILIDADE_ESPACO")) {
                value(
                    containsInAnyOrder(
                        "OF_FINTAS",
                        "OF_JOGAR_SEM_BOLA",
                        "OF_ESPACO_SEM_BOLA",
                        "OF_BLOQUEIOS",
                        "OF_OPCAO_PASSE",
                    ),
                )
            }
            jsonPath(fundamentosOf("EQUILIBRIO_ESPACO")) {
                value(
                    containsInAnyOrder(
                        "DE_CAMPO_VISUAL",
                        "DE_SALTOS_TROCAS",
                        "DE_ACOMPANHAMENTO",
                        "DE_FLUTUACAO",
                        "DE_RETORNO",
                    ),
                )
            }
        }
    }

    @Test
    fun `principles unlock with the team's level`() {
        mvc.get(url) { with(coach) }.andExpect {
            jsonPath("$.principles[?(@.nivel=='BASICO')].code") {
                value(containsInAnyOrder("PROGRESSAO", "COBERTURA_OFENSIVA", "CONTENCAO"))
            }
            jsonPath("$.principles[?(@.nivel=='ELEMENTAR')].code") { value(contains("COBERTURA_DEFENSIVA")) }
            jsonPath("$.principles[?(@.nivel=='INTERMEDIARIO')].code") {
                value(containsInAnyOrder("MOBILIDADE_ESPACO", "EQUILIBRIO_ESPACO"))
            }
        }
    }

    @Test
    fun `only coaches and admins read it`() {
        mvc.get(url).andExpect { status { isUnauthorized() } }
    }
}
