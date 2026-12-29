package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Team

/**
 * The roster queries fetch the athletes but never the coaches as well: two collections fetched in
 * one join multiply each other, and the athletes list (a bag) then holds one seat per coach. The
 * coaches load in their own query instead (see Team.coaches).
 */
interface TeamRepository : JpaRepository<Team, UUID> {

    /** Every team of [season], of any sport, without its athletes. */
    @Query("SELECT t FROM Team t JOIN FETCH t.activity a WHERE a.season = :season")
    fun findBySeason(season: String): List<Team>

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

    /** The teams of [seasons] that have no training at all and never had any created. */
    @Query(
        """
        SELECT t.id FROM Team t
        WHERE t.activity.season IN :seasons
          AND NOT EXISTS (SELECT 1 FROM TeamSeason s WHERE s.teamId = t.id AND s.generatedAt IS NOT NULL)
          AND NOT EXISTS (SELECT 1 FROM TeamEvent e WHERE e.teamId = t.id AND e.type = pt.adcca.model.enums.TeamEventType.TRAINING)
        """,
    )
    fun findIdsWithoutTrainings(seasons: Collection<String>): List<UUID>

    /** Every team of [sport], of any season. */
    @Query("SELECT t.id FROM Team t WHERE t.activity.sport = :sport")
    fun findIdsBySport(sport: String): List<UUID>

    /** The activities of the teams [ids]. */
    @Query("SELECT DISTINCT t.activity.id FROM Team t WHERE t.id IN :ids")
    fun findActivityIdsByIdIn(ids: Collection<UUID>): List<UUID>

    /** A coach's own teams: staff on them, or head coach of their activity (see CoachTeamAccess). */
    @Query(
        """
        SELECT t.id FROM Team t
        WHERE t.activity.coach.id = :coachId
           OR EXISTS (SELECT 1 FROM t.coaches c WHERE c.id = :coachId)
        """,
    )
    fun findAccessibleIdsByCoachId(coachId: UUID): List<UUID>

    /** The sports of every team [coachId] has had, in any season: they read every team of these sports. */
    @Query(
        """
        SELECT DISTINCT t.activity.sport FROM Team t
        WHERE t.activity.coach.id = :coachId
           OR EXISTS (SELECT 1 FROM t.coaches c WHERE c.id = :coachId)
        """,
    )
    fun findSportsEverCoachedBy(coachId: UUID): List<String>

    /** The teams [coachId] is on the staff of, in any season, with their activity. */
    @Query(
        """
        SELECT t FROM Team t JOIN FETCH t.activity
        WHERE EXISTS (SELECT 1 FROM t.coaches c WHERE c.id = :coachId)
        """,
    )
    fun findStaffedByCoachId(coachId: UUID): List<Team>

    /** Every team [coachId] may read: those of the sports they have ever had a team of (see CoachTeamAccess). */
    @Query(
        """
        SELECT t.id FROM Team t
        WHERE t.activity.sport IN (
            SELECT t2.activity.sport FROM Team t2
            WHERE t2.activity.coach.id = :coachId
               OR EXISTS (SELECT 1 FROM t2.coaches c WHERE c.id = :coachId)
        )
        """,
    )
    fun findReadableIdsByCoachId(coachId: UUID): List<UUID>

    /** Teams of [season] in [sports] that [coachId] is not on: the other teams the coach reads. */
    @Query(
        """
        SELECT DISTINCT t FROM Team t
        JOIN FETCH t.activity a
        LEFT JOIN FETCH t.teamAthletes ta
        LEFT JOIN FETCH ta.athlete
        WHERE a.season = :season AND a.sport IN :sports
          AND (a.coach IS NULL OR a.coach.id <> :coachId)
          AND NOT EXISTS (SELECT 1 FROM t.coaches c WHERE c.id = :coachId)
        """,
    )
    fun findOthersBySeasonAndSportIn(coachId: UUID, season: String, sports: Collection<String>): List<Team>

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

/** The team [id] with its details, or a 404. */
fun TeamRepository.requireWithDetails(id: UUID): Team =
    findByIdWithDetails(id) ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(id))
