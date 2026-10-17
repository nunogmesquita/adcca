package pt.adcca.controller

import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.CoachTodoResponse
import pt.adcca.service.CoachAuthService
import pt.adcca.service.CoachTodoService

/** The coach's to-do list for the dashboard. */
@RestController
@RequestMapping("/api/v1/coach/todos")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class CoachTodoController(
    private val coachAuthService: CoachAuthService,
    private val todos: CoachTodoService,
) {

    @GetMapping
    fun list(@AuthenticationPrincipal jwt: Jwt?): List<CoachTodoResponse> =
        todos.todos(coachAuthService.resolveCoach(jwt).id!!)
}
