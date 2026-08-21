package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.Team
import java.util.UUID

interface TeamRepository : JpaRepository<Team, UUID> {

    @Query(
        """
        SELECT DISTINCT t FROM Team t
        JOIN FETCH t.activity a
        LEFT JOIN FETCH t.coaches
        LEFT JOIN FETCH t.teamAthletes ta
        LEFT JOIN FETCH ta.athlete
        WHERE a.season = :season AND a.sport = :sport
        """,
    )
    fun findBySeasonAndSport(season: String, sport: String): List<Team>

    @Query(
        """
        SELECT DISTINCT t FROM Team t
        JOIN FETCH t.activity a
        LEFT JOIN FETCH t.coaches
        LEFT JOIN FETCH t.teamAthletes ta
        LEFT JOIN FETCH ta.athlete
        WHERE a.season = :season AND a.sport = :sport AND a.level = :level
        """,
    )
    fun findBySeasonAndSportAndLevel(season: String, sport: String, level: String): List<Team>

    @Query(
        """
        SELECT DISTINCT t FROM Team t
        JOIN FETCH t.activity a
        LEFT JOIN FETCH t.coaches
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
        LEFT JOIN FETCH t.coaches
        LEFT JOIN FETCH t.teamAthletes ta
        LEFT JOIN FETCH ta.athlete
        WHERE a.id = :activityId
        """,
    )
    fun findByActivityIdWithDetails(activityId: UUID): List<Team>

    fun existsByActivityIdAndName(activityId: UUID, name: String): Boolean

    @Query(
        """
        SELECT DISTINCT t FROM Team t
        JOIN FETCH t.activity a
        JOIN t.coaches c
        LEFT JOIN FETCH t.teamAthletes ta
        LEFT JOIN FETCH ta.athlete
        WHERE c.id = :coachId AND a.season = :season
        """,
    )
    fun findByCoachIdAndSeason(coachId: UUID, season: String): List<Team>
}
