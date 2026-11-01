package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.GameHalfRating
import pt.adcca.model.PlayerPrincipleRating

interface PlayerPrincipleRatingRepository : JpaRepository<PlayerPrincipleRating, UUID> {

    fun findByTeamId(teamId: UUID): List<PlayerPrincipleRating>

    fun findByTeamIdAndAthleteIdAndRoundAndPrincipleCode(
        teamId: UUID,
        athleteId: UUID,
        round: Int,
        principleCode: String,
    ): PlayerPrincipleRating?
}

interface GameHalfRatingRepository : JpaRepository<GameHalfRating, UUID> {

    fun findByEventIdIn(eventIds: Collection<UUID>): List<GameHalfRating>

    fun findByEventIdAndHalf(eventId: UUID, half: Int): GameHalfRating?
}
