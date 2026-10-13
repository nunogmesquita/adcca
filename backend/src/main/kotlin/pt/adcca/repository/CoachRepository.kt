package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.Coach

interface CoachRepository : JpaRepository<Coach, UUID> {
    fun findByCognitoSub(cognitoSub: String): Coach?
    fun findByCognitoSubIn(cognitoSubs: Collection<String>): List<Coach>
}
