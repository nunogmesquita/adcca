package pt.adcca.config

import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.json.JsonCompareMode
import org.springframework.test.web.servlet.get
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Season
import pt.adcca.repository.SeasonRepository

/** What the API's JSON looks like where the library and its settings decide it, and not our classes. */
class ApiJsonIT : IntegrationTestBase() {

    @Autowired
    private lateinit var seasonRepository: SeasonRepository

    @Test
    fun `a request with no user is told why in JSON`() {
        mvc.get("/api/v1/admin/seasons").andExpect {
            status { isUnauthorized() }
            content {
                contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
                json(
                    """{"title":"Unauthorized","status":401,"detail":"Autenticação necessária",
                    "type":null,"instance":null,"properties":null}""",
                    JsonCompareMode.STRICT,
                )
            }
        }
    }

    @Test
    fun `a user without the rights is told why in JSON`() {
        mvc.get("/api/v1/admin/athletes/search") { with(coachJwt) }.andExpect {
            status { isForbidden() }
            content {
                contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
                json(
                    """{"title":"Forbidden","status":403,"detail":"Sem permissões para aceder a este recurso",
                    "type":null,"instance":null,"properties":null}""",
                    JsonCompareMode.STRICT,
                )
            }
        }
    }

    /** The class calls it `isActive`. The site reads `active`, which Jackson's Kotlin module would rename. */
    @Test
    fun `a season says under active whether it is the current one`() {
        seasonRepository.save(Season(name = "2026/2027", isActive = true))

        mvc.get("/api/v1/admin/seasons") { with(adminJwt) }.andExpect {
            status { isOk() }
            jsonPath("$[0].active") { value(true) }
            jsonPath("$[0].isActive") { doesNotExist() }
        }
    }
}
