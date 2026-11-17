package pt.adcca.service

import java.time.Instant
import java.time.LocalDate
import java.util.Optional
import java.util.UUID
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.eq
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.model.Coach
import pt.adcca.model.Document
import pt.adcca.model.Parent
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.DocumentRepository
import pt.adcca.repository.ParentRepository

class CoachParentCardSyncTest {

    private val coachRepository = mock<CoachRepository>()
    private val parentRepository = mock<ParentRepository>()
    private val documentRepository = mock<DocumentRepository>()
    private val storageService = mock<StorageService>()
    private val coachFamilyService = mock<CoachFamilyService>()
    private val sync = CoachParentCardSync(
        coachRepository,
        parentRepository,
        documentRepository,
        storageService,
        coachFamilyService,
    )

    private val coach = Coach(name = "Paulo Cardoso").apply {
        id = UUID.randomUUID()
        email = "paulo@x.pt"
        cc = "12345678 9ZZ1"
        ccValidity = LocalDate.of(2030, 4, 7)
    }
    private val parent = Parent(name = "Paulo Cardoso", email = "paulo@x.pt", relation = ParentRelation.PAI)
        .apply { id = UUID.randomUUID() }
    private val card = Document(
        entityType = EntityType.COACH,
        entityId = coach.id!!,
        docType = DocumentType.CITIZEN_CARD,
        fileName = "cc.pdf",
        contentType = "application/pdf",
        fileSize = 1000,
        s3Key = "documents/COACH/${coach.id}/CITIZEN_CARD/a.pdf",
        status = DocumentStatus.ACTIVE,
        uploadedAt = Instant.now(),
    )

    private fun given(parentCards: List<Document>) {
        whenever(coachRepository.findAll()).thenReturn(listOf(coach))
        whenever(coachRepository.findById(coach.id!!)).thenReturn(Optional.of(coach))
        whenever(
            documentRepository.findByEntityTypeAndEntityIdInAndDocType(
                eq(EntityType.COACH),
                any(),
                eq(DocumentType.CITIZEN_CARD),
            ),
        ).thenReturn(listOf(card))
        whenever(
            documentRepository.findByEntityTypeAndEntityIdInAndDocType(
                EntityType.PARENT,
                listOf(parent.id!!),
                DocumentType.CITIZEN_CARD,
            ),
        ).thenReturn(parentCards)
        whenever(coachFamilyService.guardianRecordsOf(coach)).thenReturn(listOf(parent))
    }

    @Test
    fun `a parent who is a coach gets a copy of the coach's card, number and validity`() {
        given(parentCards = emptyList())

        assertThat(sync.sweep()).isEqualTo(1)

        val saved = argumentCaptor<Document>()
        verify(documentRepository).save(saved.capture())
        assertThat(saved.firstValue.entityType).isEqualTo(EntityType.PARENT)
        assertThat(saved.firstValue.entityId).isEqualTo(parent.id)
        assertThat(saved.firstValue.status).isEqualTo(DocumentStatus.ACTIVE)
        assertThat(saved.firstValue.s3Key).startsWith("documents/PARENT/${parent.id}/CITIZEN_CARD/").endsWith(".pdf")
        verify(storageService).copyObject(card.s3Key, saved.firstValue.s3Key)
        assertThat(parent.cc).isEqualTo("12345678 9ZZ1")
        assertThat(parent.ccValidity).isEqualTo(LocalDate.of(2030, 4, 7))
    }

    @Test
    fun `a parent with a card of their own keeps it`() {
        given(parentCards = listOf(card.let {
            Document(EntityType.PARENT, parent.id!!, DocumentType.CITIZEN_CARD, "mine.pdf", "application/pdf", 1, "k", DocumentStatus.ACTIVE)
        }))
        parent.cc = "87654321 0AA0"

        assertThat(sync.sweep()).isZero()

        verify(storageService, never()).copyObject(any(), any())
        assertThat(parent.cc).isEqualTo("87654321 0AA0")
    }

    @Test
    fun `confirming a coach's card copies it straight away`() {
        given(parentCards = emptyList())

        sync.onCoachCardConfirmed(CoachCardConfirmedEvent(coach.id!!))

        verify(storageService).copyObject(eq(card.s3Key), any())
    }
}
