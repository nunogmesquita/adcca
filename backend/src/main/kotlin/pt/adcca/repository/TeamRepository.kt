package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.Team
import pt.adcca.model.enums.Sport
import java.util.UUID

interface TeamRepository : JpaRepository<Team, UUID> {

    @Query(
        """
        SELECT DISTINCT t FROM Team t
        JOIN FETCH t.activity a
        JOIN FETCH a.level
        LEFT JOIN FETCH t.coach
        LEFT JOIN FETCH t.teamAthletes ta
        LEFT JOIN FETCH ta.athlete
        WHERE a.season = :season AND a.sport = :sport
        """,
    )
    fun findBySeasonAndSport(season: String, sport: Sport): List<Team>

    @Query(
        """
        SELECT DISTINCT t FROM Team t
        JOIN FETCH t.activity a
        JOIN FETCH a.level
        LEFT JOIN FETCH t.coach
        LEFT JOIN FETCH t.teamAthletes ta
        LEFT JOIN FETCH ta.athlete
        WHERE t.id = :id
        """,
    )
    fun findByIdWithDetails(id: UUID): Team?

    @Query(
        """
        SELECT DISTINCT t FROM Team t
        JOIN FETCH t.activity a
        JOIN FETCH a.level
        LEFT JOIN FETCH t.coach
        LEFT JOIN FETCH t.teamAthletes ta
        LEFT JOIN FETCH ta.athlete
        WHERE a.id = :activityId
        """,
    )
    fun findByActivityIdWithDetails(activityId: UUID): List<Team>

    fun existsByActivityIdAndName(activityId: UUID, name: String): Boolean
}
