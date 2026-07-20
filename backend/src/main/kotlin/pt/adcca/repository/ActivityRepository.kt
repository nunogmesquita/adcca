package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.Activity
import pt.adcca.model.enums.Program
import java.util.UUID

interface ActivityRepository : JpaRepository<Activity, UUID> {

    @Query(
        """
        SELECT a FROM Activity a
        JOIN FETCH a.level LEFT JOIN FETCH a.coach
        WHERE a.season = :season
        """,
    )
    fun findBySeason(season: String): List<Activity>

    @Query(
        """
        SELECT a FROM Activity a
        JOIN FETCH a.level LEFT JOIN FETCH a.coach
        WHERE a.id = :id
        """,
    )
    fun findByIdWithLevel(id: UUID): Activity?

    @Query(
        """
        SELECT a FROM Activity a
        JOIN FETCH a.level LEFT JOIN FETCH a.coach
        WHERE a.season = :season AND a.sport = :sport
        """,
    )
    fun findBySeasonAndSport(season: String, sport: String): List<Activity>

    @Query(
        """
        SELECT a FROM Activity a
        JOIN FETCH a.level LEFT JOIN FETCH a.coach
        WHERE a.season = :season AND a.program = :program
        """,
    )
    fun findBySeasonAndProgram(season: String, program: Program): List<Activity>

    @Query(
        """
        SELECT a FROM Activity a
        JOIN FETCH a.level LEFT JOIN FETCH a.coach
        WHERE a.season = :season AND a.sport = :sport AND a.level.groupKey = :levelGroupKey
        """,
    )
    fun findBySeasonAndSportAndLevelGroupKey(season: String, sport: String, levelGroupKey: String): List<Activity>
}
