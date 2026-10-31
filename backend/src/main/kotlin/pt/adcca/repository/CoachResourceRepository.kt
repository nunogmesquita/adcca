package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.CoachResource

interface CoachResourceRepository : JpaRepository<CoachResource, UUID> {

    fun findAllByOrderByTitleAsc(): List<CoachResource>

    fun existsByDocumentId(documentId: UUID): Boolean
}
