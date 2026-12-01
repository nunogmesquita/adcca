package pt.adcca.controller

import java.time.Instant
import java.time.LocalDate
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Athlete
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.service.ParentVerificationTokenService

/** The parent portal lists archived children so they can be renewed (instead of a dead end). */
class ParentPortalArchivedIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc
    @Autowired private lateinit var tokenService: ParentVerificationTokenService
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository

    @Test
    fun `my-athletes lists archived children after the active ones, flagged`() {
        val parent = parentRepository.saveAndFlush(
            Parent(
                name = "P",
                email = "portal-${System.nanoTime()}@test.com",
                relation = ParentRelation.MAE,
            ).apply { deletedAt = Instant.now() },
        )
        athleteRepository.saveAndFlush(
            Athlete(name = "Ana", birthDate = LocalDate.of(2014, 1, 1), gender = Gender.F, parent = parent)
                .apply { deletedAt = Instant.now() },
        )
        athleteRepository.saveAndFlush(
            Athlete(name = "Zé", birthDate = LocalDate.of(2016, 1, 1), gender = Gender.M, parent = parent)
                .apply { isEducatorChild = true },
        )

        mockMvc.get("/api/v1/enrollments/my-athletes") {
            header(ParentVerificationTokenService.HEADER, tokenService.issue(parent.email))
        }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(2) }
            jsonPath("$[0].name") { value("Zé") }
            jsonPath("$[0].archived") { value(false) }
            // The Férias summary prices an athlete with their educator answer, as the server does.
            jsonPath("$[0].isEducatorChild") { value(true) }
            jsonPath("$[1].name") { value("Ana") }
            jsonPath("$[1].archived") { value(true) }
        }
    }
}
