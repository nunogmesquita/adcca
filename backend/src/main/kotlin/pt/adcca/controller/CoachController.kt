package pt.adcca.controller

import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.CoachResponse
import pt.adcca.controller.dto.CreateCoachRequest
import pt.adcca.controller.dto.MyTeamResponse
import pt.adcca.controller.dto.SquadAthleteResponse
import pt.adcca.controller.dto.TeamCompetitionResponse
import pt.adcca.controller.dto.UpdateClinicalStatusRequest
import pt.adcca.controller.dto.UpdateCoachRequest
import pt.adcca.controller.dto.UpdateCompetitionRequest
import pt.adcca.error.BadRequestException
import pt.adcca.model.Coach
import pt.adcca.repository.CoachRepository
import pt.adcca.service.CoachAuthService
import pt.adcca.service.CoachCompetitionService
import pt.adcca.service.CoachService
import pt.adcca.service.CoachSquadService
import pt.adcca.service.CognitoService
import pt.adcca.service.TeamService
import java.util.UUID

@RestController
@RequestMapping("/api/v1/admin/coaches")
class CoachController(
    private val coachService: CoachService,
    private val coachRepository: CoachRepository,
    private val coachAuthService: CoachAuthService,
    private val cognitoService: CognitoService,
    private val teamService: TeamService,
    private val coachSquadService: CoachSquadService,
    private val coachCompetitionService: CoachCompetitionService,
) {

    @GetMapping
    fun listCoaches(): List<CoachResponse> {
        return coachRepository.findAll().map { it.toResponse() }
    }

    @GetMapping("/{id}")
    fun getCoach(@PathVariable id: UUID): CoachResponse = coachService.getCoachById(id)

    @GetMapping("/me")
    fun getMe(@AuthenticationPrincipal jwt: Jwt?): CoachResponse {
        val coach = coachAuthService.resolveCoach(jwt)
        return coachService.getCoachById(coach.id!!)
    }

    @PutMapping("/me")
    fun updateMe(
        @AuthenticationPrincipal jwt: Jwt?,
        @Valid @RequestBody request: UpdateCoachRequest,
    ): CoachResponse {
        val coach = coachAuthService.resolveCoach(jwt)
        return coachService.updateCoach(coach.id!!, request)
    }

    @GetMapping("/my-teams")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun getMyTeams(
        @AuthenticationPrincipal jwt: Jwt?,
        @RequestParam(required = false) season: String?,
    ): List<MyTeamResponse> {
        val coach = coachAuthService.resolveCoach(jwt)
        return teamService.getTeamsByCoach(coach.id!!, season)
    }

    @GetMapping("/my-teams/{teamId}/squad")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun getSquad(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
    ): List<SquadAthleteResponse> {
        val coach = coachAuthService.resolveCoach(jwt)
        return coachSquadService.getSquad(teamId, coach.id!!)
    }

    @PutMapping("/my-teams/{teamId}/squad/{athleteId}/clinical-status")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun updateClinicalStatus(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable athleteId: UUID,
        @Valid @RequestBody request: UpdateClinicalStatusRequest,
    ): SquadAthleteResponse {
        val coach = coachAuthService.resolveCoach(jwt)
        return coachSquadService.updateClinicalStatus(teamId, athleteId, coach.id!!, request)
    }

    @GetMapping("/my-teams/{teamId}/competition")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun getCompetition(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @RequestParam(required = false) season: String?,
    ): TeamCompetitionResponse? {
        val coach = coachAuthService.resolveCoach(jwt)
        return coachCompetitionService.getCompetition(teamId, coach.id!!, season)
    }

    @PutMapping("/my-teams/{teamId}/competition")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun upsertCompetition(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @Valid @RequestBody request: UpdateCompetitionRequest,
    ): TeamCompetitionResponse {
        val coach = coachAuthService.resolveCoach(jwt)
        return coachCompetitionService.upsertCompetition(teamId, coach.id!!, request)
    }

    @DeleteMapping("/my-teams/{teamId}/competition")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun deleteCompetition(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
    ) {
        val coach = coachAuthService.resolveCoach(jwt)
        coachCompetitionService.deleteCompetition(teamId, coach.id!!)
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    fun createCoach(@Valid @RequestBody request: CreateCoachRequest): CoachResponse {
        val coach = coachRepository.save(
            Coach(
                name = request.name.trim(),
                birthDate = request.birthDate,
                sports = request.sports ?: emptyList(),
                phone = request.phone?.ifBlank { null },
                email = request.email?.ifBlank { null },
                nif = request.nif?.ifBlank { null },
                cc = request.cc?.ifBlank { null },
                monthlyPayment = request.monthlyPayment,
            ),
        )
        return coach.toResponse()
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    fun updateCoach(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateCoachRequest,
    ): CoachResponse = coachService.updateCoach(id, request)

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    fun deleteCoach(@PathVariable id: UUID) = coachService.deleteCoach(id)

    @PostMapping("/{id}/create-account")
    @PreAuthorize("hasRole('ADMIN')")
    fun createAccount(@PathVariable id: UUID): CoachResponse {
        val coach = coachRepository.findById(id)
            .orElseThrow { pt.adcca.error.NotFoundException("Treinador não encontrado") }

        if (coach.cognitoSub != null) {
            throw BadRequestException("Este treinador já tem conta de acesso")
        }

        val email = coach.email
            ?: throw BadRequestException("O treinador necessita de um email para criar conta")

        val sub = cognitoService.createCoachAccount(email, coach.name)
        coach.cognitoSub = sub
        coachRepository.save(coach)

        return coachService.getCoachById(id)
    }

    @PostMapping("/{id}/disable-account")
    @PreAuthorize("hasRole('ADMIN')")
    fun disableAccount(@PathVariable id: UUID): CoachResponse {
        val coach = coachRepository.findById(id)
            .orElseThrow { pt.adcca.error.NotFoundException("Treinador não encontrado") }

        if (coach.cognitoSub == null) {
            throw BadRequestException("Este treinador não tem conta de acesso")
        }

        val email = coach.email
            ?: throw BadRequestException("O treinador não tem email associado")

        cognitoService.disableUser(email)
        coach.cognitoSub = null
        coachRepository.save(coach)

        return coachService.getCoachById(id)
    }
}

private fun Coach.toResponse() = CoachResponse(
    id = id.toString(),
    name = name,
    birthDate = birthDate?.toString(),
    sports = sports,
    phone = phone,
    email = email,
    nif = nif,
    cc = cc,
    monthlyPayment = monthlyPayment,
    hasAccount = cognitoSub != null,
)
