package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import pt.adcca.model.OpponentClub

interface OpponentClubRepository : JpaRepository<OpponentClub, UUID> {
    fun findByNameKey(nameKey: String): OpponentClub?
    fun findAllByOrderByNameAsc(): List<OpponentClub>

    @Query(GAME_COUNTS)
    fun gameCounts(): List<ClubGameCount>

    @Query("select count(g) from GameDetails g where g.opponentClubId = :clubId")
    fun countGames(@Param("clubId") clubId: UUID): Long

    /** Keeps the copy of the club's name on its games in step after a rename. */
    @Modifying
    @Query("update GameDetails g set g.opponent = :name where g.opponentClubId = :clubId")
    fun renameGames(@Param("clubId") clubId: UUID, @Param("name") name: String): Int

    /** Moves every game of one club to another, name copy included. */
    @Modifying
    @Query(MOVE_GAMES)
    fun moveGames(@Param("from") from: UUID, @Param("into") into: UUID, @Param("name") name: String): Int

    private companion object {
        const val GAME_COUNTS = "select g.opponentClubId as clubId, count(g) as games from GameDetails g " +
            "where g.opponentClubId is not null group by g.opponentClubId"
        const val MOVE_GAMES = "update GameDetails g set g.opponentClubId = :into, g.opponent = :name " +
            "where g.opponentClubId = :from"
    }
}

interface ClubGameCount {
    val clubId: UUID
    val games: Long
}
