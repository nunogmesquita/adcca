package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.Coach
import java.util.UUID

interface CoachRepository : JpaRepository<Coach, UUID> {
    fun findByCognitoSub(cognitoSub: String): Coach?
}
