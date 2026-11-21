package pt.adcca.service.parentportal

import java.time.LocalDate
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.anyOrNull
import org.mockito.kotlin.eq
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.error.NotFoundException
import pt.adcca.model.Athlete
import pt.adcca.model.Document
import pt.adcca.model.Parent
import pt.adcca.model.ParentChangeKind
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.DocumentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.service.DocumentService
import pt.adcca.service.familychanges.FamilyChangeLogService

@ExtendWith(MockitoExtension::class)
class ParentPortalPaperworkServiceTest {

    @InjectMocks private lateinit var service: ParentPortalPaperworkService
    @Mock private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Mock private lateinit var documentService: DocumentService
    @Mock private lateinit var documentRepository: DocumentRepository
    @Mock private lateinit var athleteRepository: AthleteRepository
    @Mock private lateinit var parentRepository: pt.adcca.repository.ParentRepository
    @Mock private lateinit var changeLog: FamilyChangeLogService

    private val parent = Parent(name = "Ana", email = "ana@test.com", relation = ParentRelation.MAE)
        .also { it.id = UUID.randomUUID() }
    private val athlete = Athlete(name = "Tomás", birthDate = LocalDate.of(2016, 3, 3), gender = Gender.M, parent = parent)
        .also { it.id = UUID.randomUUID() }

    private fun document(
        docType: DocumentType = DocumentType.PHOTO,
        entityId: UUID = athlete.id!!,
        status: DocumentStatus = DocumentStatus.ACTIVE,
    ) = Document(
        entityType = EntityType.ATHLETE,
        entityId = entityId,
        docType = docType,
        fileName = "file.jpg",
        contentType = "image/jpeg",
        s3Key = "key",
        status = status,
    ).also { it.id = UUID.randomUUID() }

    @Test
    fun `removing the photo deletes the file and records who took it away`() {
        val photo = document()
        whenever(documentRepository.findById(photo.id!!)).thenReturn(Optional.of(photo))

        service.removeDocument(parent, athlete, photo.id!!)

        verify(documentService).deleteDocument(photo.id!!)
        val changes = argumentCaptor<List<pt.adcca.model.FieldChange>>()
        verify(changeLog).record(any(), anyOrNull(), eq(ParentChangeKind.DOCUMENT), any(), changes.capture(), any())
        assertEquals("document", changes.firstValue.single().field)
        assertEquals("PHOTO", changes.firstValue.single().from)
        assertEquals(null, changes.firstValue.single().to)
    }

    @Test
    fun `a document of another athlete, another kind or not confirmed is not found`() {
        val others = listOf(
            document(entityId = UUID.randomUUID()),
            document(docType = DocumentType.MEDICAL_CLEARANCE),
            document(status = DocumentStatus.PENDING),
        )
        others.forEach { doc ->
            whenever(documentRepository.findById(doc.id!!)).thenReturn(Optional.of(doc))
            assertThrows(NotFoundException::class.java) { service.removeDocument(parent, athlete, doc.id!!) }
        }
        verify(documentService, never()).deleteDocument(any())
    }
}
