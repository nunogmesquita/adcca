package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.Enrollment
import java.util.UUID

interface EnrollmentRepository : JpaRepository<Enrollment, UUID> {
    fun findByAthleteId(athleteId: UUID): List<Enrollment>
    fun findByActivityId(activityId: UUID): List<Enrollment>
    fun findBySubmissionId(submissionId: UUID): List<Enrollment>

    @Query(
        """
        SELECT e FROM Enrollment e
        JOIN FETCH e.activity act
        WHERE e.athlete.id = :athleteId AND act.season = :season
        AND e.status = pt.adcca.model.EnrollmentStatus.ACTIVE
        """,
    )
    fun findActiveByAthleteIdAndSeason(athleteId: UUID, season: String): List<Enrollment>

    @Query(
        """
        SELECT e FROM Enrollment e
        JOIN FETCH e.athlete a
        JOIN FETCH a.parent
        JOIN e.activity act
        WHERE act.sport = :sport AND act.season = :season
        AND e.status = pt.adcca.model.EnrollmentStatus.ACTIVE
        """,
    )
    fun findActiveBySeasonAndSport(season: String, sport: String): List<Enrollment>

    @Query(
        """
        SELECT e FROM Enrollment e
        JOIN FETCH e.athlete a
        JOIN FETCH a.parent
        JOIN e.activity act
        WHERE act.sport = :sport AND act.level = :level AND act.season = :season
        AND e.status = pt.adcca.model.EnrollmentStatus.ACTIVE
        """,
    )
    fun findActiveBySeasonAndSportAndLevel(season: String, sport: String, level: String): List<Enrollment>
}
