package pt.adcca.repository

import java.time.Instant
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.Document
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType

interface DocumentRepository : JpaRepository<Document, UUID> {

    fun findByEntityTypeAndEntityId(entityType: EntityType, entityId: UUID): List<Document>

    fun findByEntityTypeAndEntityIdAndDocType(
        entityType: EntityType,
        entityId: UUID,
        docType: DocumentType,
    ): Document?

    fun findByEntityTypeAndEntityIdIn(entityType: EntityType, entityIds: Collection<UUID>): List<Document>

    fun findByEntityTypeAndEntityIdInAndDocType(
        entityType: EntityType,
        entityIds: Collection<UUID>,
        docType: DocumentType,
    ): List<Document>

    fun findByStatusAndCreatedAtBefore(status: DocumentStatus, cutoff: Instant): List<Document>
}
