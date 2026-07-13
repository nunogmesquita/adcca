package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.Parent
import java.util.Optional
import java.util.UUID

interface ParentRepository : JpaRepository<Parent, UUID> {
    fun findByEmail(email: String): Optional<Parent>
}
