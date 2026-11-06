package pt.adcca.repository

import java.time.Instant
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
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

    fun countByEntityTypeAndEntityIdAndDocTypeAndStatus(
        entityType: EntityType,
        entityId: UUID,
        docType: DocumentType,
        status: DocumentStatus,
    ): Long

    fun countByEntityTypeAndEntityIdAndDocTypeAndStatusAndCreatedAtAfter(
        entityType: EntityType,
        entityId: UUID,
        docType: DocumentType,
        status: DocumentStatus,
        createdAfter: Instant,
    ): Long

    /** Confirmed files per entity, for the owners that have any. */
    @Query(
        """
        SELECT d.entityId, COUNT(d) FROM Document d
        WHERE d.entityType = :entityType AND d.docType = :docType AND d.status = :status
        AND d.entityId IN :entityIds
        GROUP BY d.entityId
        """,
    )
    fun countPerEntity(
        entityType: EntityType,
        docType: DocumentType,
        status: DocumentStatus,
        entityIds: Collection<UUID>,
    ): List<Array<Any>>
}
