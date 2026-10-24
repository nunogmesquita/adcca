package pt.adcca.controller

import java.util.UUID
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import pt.adcca.IntegrationTestBase
import pt.adcca.model.ArchivedReason
import pt.adcca.model.AthleteEventType
import pt.adcca.service.AthleteEventService

class AthleteHistoryIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc
    @Autowired private lateinit var athleteEventService: AthleteEventService

    @Test
    fun `lists an athlete's events newest first`() {
        val athleteId = UUID.randomUUID()
        athleteEventService.record(athleteId, AthleteEventType.ARCHIVED, ArchivedReason.ADMIN_ARCHIVED)
        athleteEventService.record(
            athleteId,
            AthleteEventType.RESTORED,
            actor = AthleteEventService.parent("Ana@Example.com"),
        )
        athleteEventService.record(UUID.randomUUID(), AthleteEventType.ARCHIVED)

        mockMvc.get("/api/v1/admin/athletes/$athleteId/history")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(2) }
                jsonPath("$[0].type") { value("RESTORED") }
                jsonPath("$[0].actor") { value("parent:ana@example.com") }
                jsonPath("$[1].type") { value("ARCHIVED") }
                jsonPath("$[1].reason") { value("ADMIN_ARCHIVED") }
                jsonPath("$[1].actor") { value("system") }
            }
    }
}
