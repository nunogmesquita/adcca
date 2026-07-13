package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.Athlete
import java.util.UUID

interface AthleteRepository : JpaRepository<Athlete, UUID> {
    fun findByParentId(parentId: UUID): List<Athlete>
}
