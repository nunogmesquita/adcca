package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.Coach
import pt.adcca.model.CoachKind

interface CoachRepository : JpaRepository<Coach, UUID> {
    fun findByCognitoSub(cognitoSub: String): Coach?
    fun findByCognitoSubIn(cognitoSubs: Collection<String>): List<Coach>

    fun existsByEmailIgnoreCase(email: String): Boolean

    fun existsByActiveTrueAndKindAndEmailIgnoreCase(kind: CoachKind, email: String): Boolean

    fun existsByActiveTrueAndKindAndNif(kind: CoachKind, nif: String): Boolean

    fun findByEmailIgnoreCase(email: String): List<Coach>

    fun findByNif(nif: String): List<Coach>

    fun existsByEmailIgnoreCaseAndIdNot(email: String, id: UUID): Boolean

    /**
     * Active coaches and staff on this season's teams, or heading one of its activities, whose CC
     * validity is on file and before [cutoff].
     */
    @Query(
        """
        SELECT DISTINCT c FROM Coach c
        WHERE c.active = true
        AND c.ccValidity IS NOT NULL
        AND c.ccValidity < :cutoff
        AND (
            EXISTS (SELECT 1 FROM Team t JOIN t.coaches tc WHERE tc.id = c.id AND t.activity.season = :season)
            OR EXISTS (SELECT 1 FROM Activity a WHERE a.coach.id = c.id AND a.season = :season)
        )
        """,
    )
    fun findOnSeasonWithCcValidityBefore(cutoff: java.time.LocalDate, season: String): List<Coach>
}
