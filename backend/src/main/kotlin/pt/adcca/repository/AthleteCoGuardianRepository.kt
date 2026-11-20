package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.AthleteCoGuardian

interface AthleteCoGuardianRepository : JpaRepository<AthleteCoGuardian, UUID> {
    fun findByParentId(parentId: UUID): List<AthleteCoGuardian>
    fun findByAthleteId(athleteId: UUID): List<AthleteCoGuardian>
    fun findByAthleteIdAndParentId(athleteId: UUID, parentId: UUID): AthleteCoGuardian?
    fun existsByAthleteIdAndParentId(athleteId: UUID, parentId: UUID): Boolean

    /** Whether [parentId] co-guards a child who is not archived. */
    fun existsByParentIdAndAthleteDeletedAtIsNull(parentId: UUID): Boolean
}
