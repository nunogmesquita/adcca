package pt.adcca.repository

import java.time.Instant
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.dao.DataIntegrityViolationException
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Document
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType

class DocumentRepositoryIT : IntegrationTestBase() {

    @Autowired
    private lateinit var documentRepository: DocumentRepository

    @Test
    fun `save and find document by entity`() {
        // Given
        val athleteId = UUID.randomUUID()
        val doc = createDocument(EntityType.ATHLETE, athleteId, DocumentType.PHOTO)
        documentRepository.save(doc)

        // When
        val results = documentRepository.findByEntityTypeAndEntityId(EntityType.ATHLETE, athleteId)

        // Then
        assertEquals(1, results.size)
        assertEquals(DocumentType.PHOTO, results[0].docType)
        assertNotNull(results[0].id)
    }

    @Test
    fun `findByEntityTypeAndEntityIdAndDocType returns matching document`() {
        // Given
        val athleteId = UUID.randomUUID()
        val doc = createDocument(EntityType.ATHLETE, athleteId, DocumentType.CITIZEN_CARD)
        documentRepository.save(doc)

        // When
        val result = documentRepository.findByEntityTypeAndEntityIdAndDocType(
            EntityType.ATHLETE,
            athleteId,
            DocumentType.CITIZEN_CARD,
        )

        // Then
        assertNotNull(result)
        assertEquals("test.pdf", result!!.fileName)
    }

    @Test
    fun `findByEntityTypeAndEntityIdAndDocType returns null when not found`() {
        // When
        val result = documentRepository.findByEntityTypeAndEntityIdAndDocType(
            EntityType.PARENT,
            UUID.randomUUID(),
            DocumentType.CITIZEN_CARD,
        )

        // Then
        assertNull(result)
    }

    @Test
    fun `unique constraint prevents duplicate docType per entity`() {
        // Given
        val coachId = UUID.randomUUID()
        val doc1 = createDocument(EntityType.COACH, coachId, DocumentType.PHOTO)
        documentRepository.saveAndFlush(doc1)

        val doc2 = createDocument(EntityType.COACH, coachId, DocumentType.PHOTO)

        // Then
        assertThrows(DataIntegrityViolationException::class.java) {
            documentRepository.saveAndFlush(doc2)
        }
    }

    @Test
    fun `findByStatusAndCreatedAtBefore returns stale pending documents`() {
        // Given
        val doc = createDocument(EntityType.ATHLETE, UUID.randomUUID(), DocumentType.PHOTO)
        doc.status = DocumentStatus.PENDING
        documentRepository.saveAndFlush(doc)

        // When — cutoff in future → should find it
        val results = documentRepository.findByStatusAndCreatedAtBefore(
            DocumentStatus.PENDING,
            Instant.now().plusSeconds(60),
        )

        // Then
        assertEquals(1, results.filter { it.id == doc.id }.size)
    }

    private fun createDocument(
        entityType: EntityType,
        entityId: UUID,
        docType: DocumentType,
    ): Document {
        return Document(
            entityType = entityType,
            entityId = entityId,
            docType = docType,
            fileName = "test.pdf",
            contentType = "application/pdf",
            fileSize = 1024,
            s3Key = "documents/${entityType.name}/$entityId/${docType.name}/${UUID.randomUUID()}.pdf",
            status = DocumentStatus.ACTIVE,
        )
    }
}
