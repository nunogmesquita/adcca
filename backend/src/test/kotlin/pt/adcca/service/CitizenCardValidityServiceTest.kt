package pt.adcca.service

import java.time.Instant
import java.time.LocalDate
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.eq
import org.mockito.kotlin.isNull
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.verifyNoInteractions
import org.mockito.kotlin.whenever
import pt.adcca.config.BusinessTime
import pt.adcca.controller.dto.DocumentResponse
import pt.adcca.error.BadRequestException
import pt.adcca.model.Athlete
import pt.adcca.model.Coach
import pt.adcca.model.Document
import pt.adcca.model.Parent
import pt.adcca.model.ParentChangeActor
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.DocumentRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.service.familychanges.FamilyChangeLogService

@ExtendWith(MockitoExtension::class)
class CitizenCardValidityServiceTest {

    @Mock private lateinit var documentService: DocumentService
    @Mock private lateinit var documentRepository: DocumentRepository
    @Mock private lateinit var athleteRepository: AthleteRepository
    @Mock private lateinit var parentRepository: ParentRepository
    @Mock private lateinit var coachRepository: CoachRepository
    @Mock private lateinit var familyChangeLog: FamilyChangeLogService

    @InjectMocks private lateinit var service: CitizenCardValidityService

    private val docId = UUID.randomUUID()
    private val today = LocalDate.now(BusinessTime.ZONE_ID)
    private val newExpiry = today.plusYears(10)
    private val parent = Parent(name = "P", email = "p@t.com", relation = ParentRelation.PAI)
        .apply { id = UUID.randomUUID() }

    private fun document(entityType: EntityType, entityId: UUID, docType: DocumentType = DocumentType.CITIZEN_CARD) =
        Document(
            entityType = entityType,
            entityId = entityId,
            docType = docType,
            fileName = "cc.pdf",
            contentType = "application/pdf",
            s3Key = "k",
        ).apply { id = docId }

    private fun response() = DocumentResponse(
        id = docId.toString(),
        entityType = "ATHLETE",
        entityId = UUID.randomUUID().toString(),
        docType = "CITIZEN_CARD",
        fileName = "cc.pdf",
        contentType = "application/pdf",
        fileSize = 1,
        downloadUrl = null,
        uploadedAt = null,
    )

    @Test
    fun `without a date the upload is only confirmed`() {
        val expected = response()
        whenever(documentService.confirmUpload(docId)).thenReturn(expected)

        assertEquals(expected, service.confirmUpload(docId, null))

        verifyNoInteractions(documentRepository, athleteRepository, parentRepository, coachRepository)
    }

    @Test
    fun `a new athlete card sets the athlete's validity and clears the renewal request`() {
        val athlete = Athlete(name = "A", birthDate = LocalDate.of(2015, 1, 1), gender = Gender.M, parent = parent)
            .apply {
                id = UUID.randomUUID()
                ccValidity = today.minusDays(3)
                ccRenewalRequestedAt = Instant.now()
            }
        whenever(documentRepository.findById(docId)).thenReturn(Optional.of(document(EntityType.ATHLETE, athlete.id!!)))
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(documentService.confirmUpload(docId)).thenReturn(response())

        service.confirmUpload(docId, newExpiry)

        assertEquals(newExpiry, athlete.ccValidity)
        assertNull(athlete.ccRenewalRequestedAt)
        verify(athleteRepository).save(athlete)
        verify(familyChangeLog).recordEdit(eq(parent.id!!), eq(athlete.id), eq(ParentChangeActor.ADMIN), any(), any(), any())
    }

    @Test
    fun `a new guardian card sets the guardian's validity`() {
        whenever(documentRepository.findById(docId)).thenReturn(Optional.of(document(EntityType.PARENT, parent.id!!)))
        whenever(parentRepository.findById(parent.id!!)).thenReturn(Optional.of(parent))
        whenever(documentService.confirmUpload(docId)).thenReturn(response())

        service.confirmUpload(docId, today)

        assertEquals(today, parent.ccValidity)
        verify(parentRepository).save(parent)
        verify(familyChangeLog).recordEdit(eq(parent.id!!), isNull(), eq(ParentChangeActor.ADMIN), any(), any(), any())
    }

    @Test
    fun `a new coach card sets the coach's validity`() {
        val coach = Coach(name = "Rita", fullName = "Rita", email = "rita@adcca.pt").apply { id = UUID.randomUUID() }
        whenever(documentRepository.findById(docId)).thenReturn(Optional.of(document(EntityType.COACH, coach.id!!)))
        whenever(coachRepository.findById(coach.id!!)).thenReturn(Optional.of(coach))
        whenever(documentService.confirmUpload(docId)).thenReturn(response())

        service.confirmUpload(docId, newExpiry)

        assertEquals(newExpiry, coach.ccValidity)
        verify(coachRepository).save(coach)
    }

    @Test
    fun `an expired date is refused before anything is confirmed`() {
        whenever(documentRepository.findById(docId)).thenReturn(Optional.of(document(EntityType.PARENT, parent.id!!)))

        assertThrows<BadRequestException> { service.confirmUpload(docId, today.minusDays(1)) }

        verify(documentService, never()).confirmUpload(any())
    }

    @Test
    fun `a date sent with another document is refused`() {
        whenever(documentRepository.findById(docId))
            .thenReturn(Optional.of(document(EntityType.PARENT, parent.id!!, DocumentType.PHOTO)))

        assertThrows<BadRequestException> { service.confirmUpload(docId, newExpiry) }

        verify(documentService, never()).confirmUpload(any())
    }
}
