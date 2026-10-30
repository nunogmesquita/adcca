package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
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
}
