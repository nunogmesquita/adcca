package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.LinkCoachChildRequest
import pt.adcca.service.CoachFamilyService

/** Admin-only, unlike the athlete and guardian pages it feeds: the coach panel never sees this. */
@RestController
@RequestMapping("/api/v1/admin/coaches")
@PreAuthorize("hasRole('ADMIN')")
class CoachFamilyController(
    private val coachFamilyService: CoachFamilyService,
) {

    @GetMapping("/{id}/family")
    fun forCoach(@PathVariable id: UUID) = coachFamilyService.forCoach(id)

    @GetMapping("/family/athletes/{athleteId}")
    fun forAthlete(@PathVariable athleteId: UUID) = coachFamilyService.forAthlete(athleteId)

    @GetMapping("/family/parents")
    fun guardians() = coachFamilyService.guardians()

    @PostMapping("/{id}/children")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun link(@PathVariable id: UUID, @Valid @RequestBody request: LinkCoachChildRequest) =
        coachFamilyService.link(id, request.athleteId, request.applyDiscount)

    @DeleteMapping("/{id}/children/{athleteId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun unlink(@PathVariable id: UUID, @PathVariable athleteId: UUID) = coachFamilyService.unlink(id, athleteId)
}
