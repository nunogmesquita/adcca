package pt.adcca.repository

import java.time.LocalDate
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.Coach
import pt.adcca.model.CoachKind

interface CoachRepository : JpaRepository<Coach, UUID> {
    fun findByCognitoSub(cognitoSub: String): Coach?
    fun findByCognitoSubIn(cognitoSubs: Collection<String>): List<Coach>

    /** Whether anything refers to the coach: activities, team staff, seasons, orders or payments. */
    @Query(
        nativeQuery = true,
        value = """
        SELECT EXISTS (SELECT 1 FROM activities WHERE coach_id = :id)
            OR EXISTS (SELECT 1 FROM team_coaches WHERE coach_id = :id)
            OR EXISTS (SELECT 1 FROM season_coaches WHERE coach_id = :id)
            OR EXISTS (SELECT 1 FROM equipment_orders WHERE coach_id = :id)
            OR EXISTS (SELECT 1 FROM financial_entries WHERE coach_id = :id)
        """,
    )
    fun hasHistory(id: UUID): Boolean

    /** Active coaches with a TPTD or UEFA licence that ends on or before [date]. */
    @Query(
        """
        SELECT c FROM Coach c
        WHERE c.active = true AND c.kind = :kind
          AND (c.tptdValidUntil <= :date OR c.uefaValidUntil <= :date)
        """,
    )
    fun findWithLicenceEndingBy(kind: CoachKind, date: LocalDate): List<Coach>

    fun existsByEmailIgnoreCase(email: String): Boolean

    fun existsByEmailIgnoreCaseAndIdNot(email: String, id: UUID): Boolean
}
