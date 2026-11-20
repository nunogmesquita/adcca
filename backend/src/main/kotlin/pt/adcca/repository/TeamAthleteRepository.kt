package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId

interface TeamAthleteRepository : JpaRepository<TeamAthlete, TeamAthleteId> {

    fun findByIdAthleteId(athleteId: UUID): List<TeamAthlete>

    /** The athlete's team memberships in [season], with each team and its activity loaded. */
    @Query(
        """
        SELECT ta FROM TeamAthlete ta
        JOIN FETCH ta.team t
        JOIN FETCH t.activity a
        WHERE ta.id.athleteId = :athleteId AND a.season = :season
        ORDER BY a.sport, a.level, t.name
        """,
    )
    fun findByAthleteIdAndSeason(athleteId: UUID, season: String): List<TeamAthlete>

    fun existsByIdTeamIdAndIdAthleteId(teamId: UUID, athleteId: UUID): Boolean

    @Query("SELECT DISTINCT ta.id.athleteId FROM TeamAthlete ta WHERE ta.id.teamId IN :teamIds")
    fun findAthleteIdsByTeamIdIn(teamIds: Collection<UUID>): List<UUID>

    /** Athletes on the teams who still have an ACTIVE enrollment in the team's activity. */
    @Query(
        """
        SELECT DISTINCT ta.id.athleteId FROM TeamAthlete ta, Enrollment e
        WHERE ta.id.teamId IN :teamIds
          AND e.athlete.id = ta.id.athleteId
          AND e.activity.id = ta.team.activity.id
          AND e.status = pt.adcca.model.EnrollmentStatus.ACTIVE
        """,
    )
    fun findActiveAthleteIdsByTeamIdIn(teamIds: Collection<UUID>): List<UUID>

    /**
     * The seats of [parentId]'s children (co-guarded ones included) that open a team gallery: on the
     * roster, with an ACTIVE enrollment in the team's sport that season (the rule that keeps them there).
     */
    @Query(
        """
        SELECT ta FROM TeamAthlete ta
        JOIN FETCH ta.team t
        JOIN FETCH t.activity a
        JOIN FETCH ta.athlete ath
        WHERE (
              ath.parent.id = :parentId OR EXISTS (
                  SELECT 1 FROM AthleteCoGuardian g WHERE g.athlete.id = ath.id AND g.parent.id = :parentId
              )
          )
          AND ath.deletedAt IS NULL
          AND EXISTS (
              SELECT 1 FROM Enrollment e
              WHERE e.athlete.id = ath.id
                AND e.status = pt.adcca.model.EnrollmentStatus.ACTIVE
                AND e.activity.sport = a.sport
                AND e.activity.season = a.season
          )
        ORDER BY a.sport, t.name, ath.name
        """,
    )
    fun findGallerySeatsOfParent(parentId: UUID): List<TeamAthlete>
}
