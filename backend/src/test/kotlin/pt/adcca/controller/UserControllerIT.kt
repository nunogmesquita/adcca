package pt.adcca.controller

import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import pt.adcca.IntegrationTestBase
import pt.adcca.error.Messages

// Cognito is disabled in the test profile, so the pool reads as empty.
class UserControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Test
    fun `Should list users`() {
        mockMvc.get("/api/v1/admin/users")
            .andExpect {
                status { isOk() }
                jsonPath("$") { isArray() }
            }
    }

    @Test
    fun `Should report an unknown user as not found`() {
        mockMvc.post("/api/v1/admin/users/ghost@adcca.pt/admin")
            .andExpect {
                status { isNotFound() }
                jsonPath("$.detail") { value(Messages.USER_NOT_FOUND) }
            }
    }

    @Test
    fun `Should return 400 when inviting an admin with an invalid email`() {
        mockMvc.post("/api/v1/admin/users/invite") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"email":"not-an-email"}"""
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should return 400 when inviting an admin with a blank email`() {
        mockMvc.post("/api/v1/admin/users/invite") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"email":""}"""
        }.andExpect {
            status { isBadRequest() }
        }
    }
}
