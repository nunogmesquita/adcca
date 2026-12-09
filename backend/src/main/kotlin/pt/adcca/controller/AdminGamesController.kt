package pt.adcca.controller

import jakarta.validation.Valid
import java.time.LocalDate
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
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
import pt.adcca.config.BusinessTime
import pt.adcca.controller.dto.AdminGameResponse
import pt.adcca.controller.dto.BulkGamesRequest
import pt.adcca.controller.dto.GameAtStakeResponse
import pt.adcca.controller.dto.GameTeamResponse
import pt.adcca.controller.dto.TeamCompetitionResponse
import pt.adcca.controller.dto.TeamEventRequest
import pt.adcca.service.AdminGamesService
import pt.adcca.service.CoachCompetitionService

/** The admin's Jogos page: every Futsal and Voleibol team's games, loaded and scored by the club. */
@RestController
@RequestMapping("/api/v1/admin/games")
@PreAuthorize("hasRole('ADMIN')")
class AdminGamesController(
    private val service: AdminGamesService,
    private val competitionService: CoachCompetitionService,
) {

    @GetMapping("/teams")
    fun teams(@RequestParam season: String): List<GameTeamResponse> = service.teams(season)

    /** A team's competitions, for picking the one an official game belongs to. */
    @GetMapping("/teams/{teamId}/competitions")
    fun competitions(@PathVariable teamId: UUID): List<TeamCompetitionResponse> = competitionService.listForAdmin(
        teamId,
    )

    /** A team's whole season, or every team's games between two days. */
    @GetMapping
    fun games(
        @RequestParam(required = false) teamId: UUID?,
        @RequestParam(required = false) season: String?,
        @RequestParam(required = false) from: LocalDate?,
        @RequestParam(required = false) to: LocalDate?,
    ): List<AdminGameResponse> =
        if (teamId != null) {
            service.seasonGames(teamId)
        } else {
            service.between(season.orEmpty(), from ?: BusinessTime.today(), to ?: from ?: BusinessTime.today())
        }

    @PostMapping("/teams/{teamId}")
    @ResponseStatus(HttpStatus.CREATED)
    fun create(@PathVariable teamId: UUID, @Valid @RequestBody request: TeamEventRequest): AdminGameResponse =
        service.create(teamId, request)

    @PostMapping("/teams/{teamId}/bulk")
    @ResponseStatus(HttpStatus.CREATED)
    fun createAll(@PathVariable teamId: UUID, @Valid @RequestBody request: BulkGamesRequest): List<AdminGameResponse> =
        service.createAll(teamId, request.games)

    @PutMapping("/teams/{teamId}/{eventId}")
    fun update(
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @Valid @RequestBody request: TeamEventRequest,
    ): AdminGameResponse = service.update(teamId, eventId, request)

    @DeleteMapping("/teams/{teamId}/{eventId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun delete(@PathVariable teamId: UUID, @PathVariable eventId: UUID) = service.delete(teamId, eventId)

    @GetMapping("/teams/{teamId}/{eventId}/at-stake")
    fun atStake(@PathVariable teamId: UUID, @PathVariable eventId: UUID): GameAtStakeResponse =
        service.atStake(teamId, eventId)
}
