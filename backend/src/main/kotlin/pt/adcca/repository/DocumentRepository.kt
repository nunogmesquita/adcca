package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.Document
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import java.time.Instant
import java.util.UUID

interface DocumentRepository : JpaRepository<Document, UUID> {

    fun findByEntityTypeAndEntityId(entityType: EntityType, entityId: UUID): List<Document>

    fun findByEntityTypeAndEntityIdAndDocType(
        entityType: EntityType,
        entityId: UUID,
        docType: DocumentType,
    ): Document?

    fun findByStatusAndCreatedAtBefore(status: DocumentStatus, cutoff: Instant): List<Document>
}
