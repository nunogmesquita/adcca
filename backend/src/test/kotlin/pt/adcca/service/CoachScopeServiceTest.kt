package pt.adcca.service

import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever
import org.springframework.mock.web.MockHttpServletRequest
import org.springframework.security.authentication.TestingAuthenticationToken
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.web.context.request.RequestContextHolder
import org.springframework.web.context.request.ServletRequestAttributes
import pt.adcca.error.ForbiddenException
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.TeamAthleteRepository
import pt.adcca.repository.TeamRepository

class CoachScopeServiceTest {

    private val coachAuthService = mock<CoachAuthService>()
    private val service = CoachScopeService(
        coachAuthService,
        mock<ActivityRepository>(),
        mock<TeamRepository>(),
        mock<EnrollmentRepository>(),
        mock<TeamAthleteRepository>(),
        mock<AthleteRepository>(),
    )

    @AfterEach
    fun clear() {
        SecurityContextHolder.clearContext()
        RequestContextHolder.resetRequestAttributes()
    }

    private fun actAsAdmin(panel: String?) {
        SecurityContextHolder.getContext().authentication =
            TestingAuthenticationToken("admin", "x", "ROLE_ADMIN")
        val request = MockHttpServletRequest()
        panel?.let { request.addHeader(CoachScopeService.PANEL_HEADER, it) }
        RequestContextHolder.setRequestAttributes(ServletRequestAttributes(request))
    }

    @Test
    fun `an admin outside the coach panel sees everything`() {
        actAsAdmin(panel = null)

        assertNull(service.currentScope())
    }

    @Test
    fun `an admin who is not a coach sees everything even from the coach panel`() {
        actAsAdmin(panel = "coach")
        whenever(coachAuthService.resolveCoach(org.mockito.kotlin.anyOrNull()))
            .thenThrow(ForbiddenException("Nenhum treinador associado a esta conta", CoachAuthService.NOT_A_COACH))

        assertNull(service.currentScope())
    }
}
