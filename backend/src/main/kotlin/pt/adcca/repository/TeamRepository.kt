package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.Team

/**
 * The roster queries fetch the athletes but never the coaches as well: two collections fetched in
 * one join multiply each other, and the athletes list (a bag) then holds one seat per coach. The
 * coaches load in their own query instead (see Team.coaches).
 */
interface TeamRepository : JpaRepository<Team, UUID> {

    @Query(
        """
        SELECT DISTINCT t FROM Team t
        JOIN FETCH t.activity a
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
        LEFT JOIN FETCH a.coach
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
        LEFT JOIN FETCH t.teamAthletes ta
        LEFT JOIN FETCH ta.athlete
        WHERE a.id = :activityId
        """,
    )
    fun findByActivityIdWithDetails(activityId: UUID): List<Team>

    @Query("SELECT t FROM Team t WHERE t.activity.id IN :activityIds")
    fun findByActivityIdIn(activityIds: Collection<UUID>): List<Team>

    fun existsByActivityIdAndName(activityId: UUID, name: String): Boolean

    @Query(
        """
        SELECT DISTINCT t FROM Team t
        JOIN FETCH t.activity a
        LEFT JOIN FETCH t.teamAthletes ta
        LEFT JOIN FETCH ta.athlete
        WHERE a.season = :season AND (
            a.coach.id = :coachId OR
            EXISTS (SELECT 1 FROM t.coaches c WHERE c.id = :coachId)
        )
        """,
    )
    fun findByCoachIdAndSeason(coachId: UUID, season: String): List<Team>

    @Query(
        "SELECT DISTINCT t FROM Team t JOIN FETCH t.activity JOIN t.teamAthletes ta WHERE ta.athlete.id = :athleteId",
    )
    fun findByAthleteId(athleteId: UUID): List<Team>

    /** Activities of the teams [coachId] is assigned to (used to scope the coach panel). */
    @Query("SELECT DISTINCT t.activity.id FROM Team t JOIN t.coaches c WHERE c.id = :coachId")
    fun findActivityIdsByCoachId(coachId: UUID): List<UUID>

    @Query("SELECT t.id FROM Team t WHERE t.activity.id IN :activityIds")
    fun findIdsByActivityIdIn(activityIds: Collection<UUID>): List<UUID>

    /** Every team of [sport], of any season. */
    @Query("SELECT t.id FROM Team t WHERE t.activity.sport = :sport")
    fun findIdsBySport(sport: String): List<UUID>

    /** Teams [coachId] may open: staff on them, or head coach of their activity (see CoachTeamAccess). */
    @Query(
        """
        SELECT t.id FROM Team t
        WHERE t.activity.coach.id = :coachId
           OR EXISTS (SELECT 1 FROM t.coaches c WHERE c.id = :coachId)
        """,
    )
    fun findAccessibleIdsByCoachId(coachId: UUID): List<UUID>

    /** The sports of the teams [coachId] may open in [season], by the same rule as [findAccessibleIdsByCoachId]. */
    @Query(
        """
        SELECT DISTINCT t.activity.sport FROM Team t
        WHERE t.activity.season = :season AND (
            t.activity.coach.id = :coachId OR
            EXISTS (SELECT 1 FROM t.coaches c WHERE c.id = :coachId)
        )
        """,
    )
    fun findSportsByCoachIdAndSeason(coachId: UUID, season: String): List<String>
}
