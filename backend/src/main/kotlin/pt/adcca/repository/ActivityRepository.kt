package pt.adcca.repository

import jakarta.persistence.LockModeType
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Lock
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.Activity

interface ActivityRepository : JpaRepository<Activity, UUID> {

    /**
     * Locks the activity row for the current transaction so concurrent enrollments serialize on it.
     * Used before a capacity check to prevent two enrollments both passing the check at the boundary.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT a FROM Activity a WHERE a.id = :id")
    fun findByIdForUpdate(id: UUID): Activity?

    @Query(
        """
        SELECT a FROM Activity a
        LEFT JOIN FETCH a.coach
        LEFT JOIN FETCH a.kit
        WHERE a.season = :season
        """,
    )
    fun findBySeason(season: String): List<Activity>

    @Query(
        """
        SELECT a FROM Activity a
        LEFT JOIN FETCH a.coach
        LEFT JOIN FETCH a.kit
        WHERE a.id = :id
        """,
    )
    fun findByIdWithLevel(id: UUID): Activity?

    @Query(
        """
        SELECT a FROM Activity a
        LEFT JOIN FETCH a.coach
        LEFT JOIN FETCH a.kit
        WHERE a.season = :season AND a.sport = :sport
        """,
    )
    fun findBySeasonAndSport(season: String, sport: String): List<Activity>

    @Query(
        """
        SELECT a FROM Activity a
        LEFT JOIN FETCH a.coach
        LEFT JOIN FETCH a.kit
        WHERE a.season = :season AND a.sport = :sport AND a.level = :level
        """,
    )
    fun findBySeasonAndSportAndLevel(season: String, sport: String, level: String): List<Activity>

    /** The activities of [season] that sell one of the kits in [kitNames]. */
    @Query("SELECT a FROM Activity a WHERE a.kit.name IN :kitNames AND a.season = :season")
    fun findByKitNamesAndSeason(kitNames: Collection<String>, season: String): List<Activity>

    @Query("SELECT DISTINCT a.level FROM Activity a WHERE a.sport = :sport ORDER BY a.level")
    fun findDistinctLevelsBySport(sport: String): List<String>

    /** Activities whose head coach is [coachId] (used to scope the coach panel). */
    @Query("SELECT a.id FROM Activity a WHERE a.coach.id = :coachId")
    fun findIdsByCoachId(coachId: UUID): List<UUID>

    fun existsByCoachId(coachId: UUID): Boolean

    fun findByCoachId(coachId: UUID): List<Activity>
}
