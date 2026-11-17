package pt.adcca.service

import java.time.Instant
import java.time.LocalDate
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.Mockito
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.eq
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.controller.dto.CreateCoachRequest
import pt.adcca.controller.dto.DocumentResponse
import pt.adcca.controller.dto.StaffFunctionRequest
import pt.adcca.controller.dto.StaffFunctionResponse
import pt.adcca.controller.dto.UpdateCoachRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.NotFoundException
import pt.adcca.model.SportEntity
import pt.adcca.model.Coach
import pt.adcca.model.CoachKind
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.StaffFunction
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.SportRepository

@ExtendWith(MockitoExtension::class)
class CoachServiceTest {

    @InjectMocks
    private lateinit var coachService: CoachService

    @Mock
    private lateinit var coachRepository: CoachRepository

    @Mock
    private lateinit var documentService: DocumentService

    @Mock
    private lateinit var coachPaymentService: CoachPaymentService

    @Mock
    private lateinit var sportRepository: SportRepository

    @Mock
    private lateinit var coachAccountService: CoachAccountService

    @Mock
    private lateinit var staffRoleService: CoachStaffRoleService

    @Mock
    private lateinit var activityRepository: pt.adcca.repository.ActivityRepository

    @Mock
    private lateinit var equipmentOrderRepository: pt.adcca.repository.EquipmentOrderRepository

    private val knownSports = listOf("Futsal", "Voleibol", "Xadrez").map { SportEntity(sport = it) }

    @BeforeEach
    fun setUp() {
        Mockito.lenient().`when`(documentService.getDocuments(any(), any())).thenReturn(emptyList())
        Mockito.lenient().`when`(sportRepository.findAllById(any<Iterable<String>>())).thenAnswer { call ->
            val asked = (call.arguments[0] as Iterable<*>).toSet()
            knownSports.filter { it.sport in asked }
        }
    }

    private fun createCoach(
        id: UUID = UUID.randomUUID(),
        name: String = "João Silva",
        birthDate: LocalDate? = LocalDate.of(1985, 4, 20),
        sports: List<String> = listOf("Futsal"),
        phone: String? = "912345678",
        email: String? = "joao@adcca.pt",
        nif: String? = "123456789",
        cc: String? = null,
    ): Coach {
        val coach = Coach(
            name = name,
            birthDate = birthDate,
            sports = sports,
            phone = phone,
            email = email,
            nif = nif,
            cc = cc,
        )
        coach.id = id
        coach.createdAt = Instant.now()
        coach.updatedAt = Instant.now()
        return coach
    }

    private fun documentResponse(docType: DocumentType): DocumentResponse = DocumentResponse(
        id = UUID.randomUUID().toString(),
        entityType = EntityType.COACH.name,
        entityId = UUID.randomUUID().toString(),
        docType = docType.name,
        fileName = "${docType.name.lowercase()}.pdf",
        contentType = "application/pdf",
        fileSize = 1024,
        downloadUrl = "https://s3.example.com/${docType.name}",
        uploadedAt = Instant.now().toString(),
    )

    // --- getCoachById ---

    @Test
    fun `Should list everyone with their roles and which documents they have`() {
        val id = UUID.randomUUID()
        val role = StaffFunctionResponse(StaffFunction.DELEGADO, null)
        whenever(coachRepository.findAll()).thenReturn(listOf(createCoach(id = id)))
        whenever(staffRoleService.rolesOf(listOf(id))).thenReturn(mapOf(id to listOf(role)))
        whenever(documentService.getDocumentTypes(EntityType.COACH, listOf(id)))
            .thenReturn(mapOf(id to listOf("CITIZEN_CARD")))
        whenever(documentService.getPhotoUrls(EntityType.COACH, listOf(id)))
            .thenReturn(mapOf(id to "https://s3.example.com/photo.jpg"))

        val listed = coachService.listCoaches().single()

        assertEquals("https://s3.example.com/photo.jpg", listed.photoUrl)
        assertEquals(listOf(role), listed.staffRoles)
        assertEquals(listOf("CITIZEN_CARD"), listed.documentTypes)
        Mockito.verify(documentService, Mockito.never()).getDocuments(any(), any())
    }

    @Test
    fun `Should return coach by ID`() {
        // Given
        val id = UUID.randomUUID()
        val coach = createCoach(id = id, name = "João Silva")
        whenever(coachRepository.findById(id)).thenReturn(Optional.of(coach))

        // When
        val result = coachService.getCoachById(id)

        // Then
        assertEquals(id.toString(), result.id)
        assertEquals("João Silva", result.name)
        assertEquals("1985-04-20", result.birthDate)
        assertEquals(listOf("Futsal"), result.sports)
        assertEquals("912345678", result.phone)
        assertEquals("joao@adcca.pt", result.email)
        assertEquals("123456789", result.nif)
    }

    @Test
    fun `Should map all four coach document types to their Portuguese labels`() {
        // Given
        val id = UUID.randomUUID()
        val coach = createCoach(id = id)
        whenever(coachRepository.findById(id)).thenReturn(Optional.of(coach))
        whenever(documentService.getDocuments(EntityType.COACH, id)).thenReturn(
            listOf(
                documentResponse(DocumentType.PHOTO),
                documentResponse(DocumentType.CITIZEN_CARD),
                documentResponse(DocumentType.TPTD_CERTIFICATE),
                documentResponse(DocumentType.UEFA_LICENSE),
                documentResponse(DocumentType.CRIMINAL_RECORD),
            ),
        )

        // When
        val result = coachService.getCoachById(id)

        // Then
        val labelsByType = result.documents.associate { it.docType to it.label }
        assertEquals(AthleteService.PHOTO_DOCUMENT_TYPE, labelsByType[DocumentType.PHOTO.name])
        assertEquals(AthleteService.CC_DOCUMENT_TYPE, labelsByType[DocumentType.CITIZEN_CARD.name])
        assertEquals(
            AthleteService.TPTD_CERTIFICATE_DOCUMENT_TYPE,
            labelsByType[DocumentType.TPTD_CERTIFICATE.name],
        )
        assertEquals(AthleteService.UEFA_LICENSE_DOCUMENT_TYPE, labelsByType[DocumentType.UEFA_LICENSE.name])
        assertEquals(
            AthleteService.CRIMINAL_RECORD_DOCUMENT_TYPE,
            labelsByType[DocumentType.CRIMINAL_RECORD.name],
        )
        assertEquals(
            result.documents.first { it.docType == DocumentType.PHOTO.name }.downloadUrl,
            result.photoUrl,
        )
    }

    @Test
    fun `Should throw NotFoundException for unknown coach ID`() {
        // Given
        val unknownId = UUID.randomUUID()
        whenever(coachRepository.findById(unknownId)).thenReturn(Optional.empty())

        // When / Then
        assertThrows(NotFoundException::class.java) {
            coachService.getCoachById(unknownId)
        }
    }

    // --- updateCoach ---

    @Test
    fun `Should update coach fields`() {
        // Given
        val id = UUID.randomUUID()
        val coach = createCoach(id = id, name = "Old Name")
        whenever(coachRepository.findById(id)).thenReturn(Optional.of(coach))
        whenever(coachRepository.save(any<Coach>())).thenAnswer { it.arguments[0] }

        val request = UpdateCoachRequest(
            fullName = "New Name",
            birthDate = LocalDate.of(1990, 6, 15),
            sports = listOf("Voleibol", "Futsal"),
            phone = "919876543",
            email = "new@adcca.pt",
            nif = "987654321",
            cc = "12345678ZZ9",
        )

        // When
        val result = coachService.updateCoach(id, request)

        // Then
        assertEquals("New Name", result.name)
        assertEquals("1990-06-15", result.birthDate)
        assertEquals(listOf("Voleibol", "Futsal"), result.sports)
        assertEquals("919876543", result.phone)
        assertEquals("new@adcca.pt", result.email)
        assertEquals("987654321", result.nif)
        assertEquals("12345678ZZ9", result.cc)
        verify(coachRepository).save(coach)
    }

    @Test
    fun `Should require a name on create`() {
        val ex = assertThrows(BadRequestException::class.java) {
            coachService.createCoach(CreateCoachRequest(fullName = "  "))
        }

        assertEquals("Nome é obrigatório", ex.message)
        Mockito.verify(coachRepository, Mockito.never()).save(any<Coach>())
    }

    @Test
    fun `Should refuse an email another coach already uses, ignoring case`() {
        whenever(coachRepository.existsByEmailIgnoreCase("Joao@Adcca.pt")).thenReturn(true)

        val ex = assertThrows(ConflictException::class.java) {
            coachService.createCoach(CreateCoachRequest(fullName = "João", gender = Gender.M, email = "Joao@Adcca.pt"))
        }

        assertEquals("Já existe um treinador com este email", ex.message)
    }

    @Test
    fun `Should let a coach keep their own email on update`() {
        val id = UUID.randomUUID()
        whenever(coachRepository.findById(id)).thenReturn(Optional.of(createCoach(id = id)))
        whenever(coachRepository.existsByEmailIgnoreCaseAndIdNot("joao@adcca.pt", id)).thenReturn(false)
        whenever(coachRepository.save(any<Coach>())).thenAnswer { it.arguments[0] }

        val result = coachService.updateCoach(id, UpdateCoachRequest(fullName = "João Silva", email = "joao@adcca.pt"))

        assertEquals("joao@adcca.pt", result.email)
    }

    @Test
    fun `Should store a staff member who cannot be invited`() {
        whenever(coachRepository.save(any<Coach>())).thenAnswer {
            (it.arguments[0] as Coach).apply { id = UUID.randomUUID() }
        }

        val roles = listOf(StaffFunctionRequest(StaffFunction.DELEGADO))
        whenever(staffRoleService.validated(roles)).thenReturn(roles)

        val result = coachService.createCoach(
            CreateCoachRequest(fullName = "Bruno Abílio", gender = Gender.M, kind = CoachKind.STAFF, staffRoles = roles),
        )

        assertEquals(CoachKind.STAFF, result.kind)
        verify(staffRoleService).replace(any(), eq(roles))
        assertEquals("Abílio", result.fullName.substringAfter(" "))
    }

    @Test
    fun `Should refuse a sport that is not in the sports table`() {
        val id = UUID.randomUUID()
        whenever(coachRepository.findById(id)).thenReturn(Optional.of(createCoach(id = id)))

        val ex = assertThrows(BadRequestException::class.java) {
            coachService.updateCoach(id, UpdateCoachRequest(fullName = "Coach", sports = listOf("Futsal", "Quidditch")))
        }

        assertEquals("Modalidade desconhecida: Quidditch", ex.message)
        Mockito.verify(coachRepository, Mockito.never()).save(any<Coach>())
    }

    @Test
    fun `Should trim name and normalize blank optional fields to null on update`() {
        // Given
        val id = UUID.randomUUID()
        val coach = createCoach(id = id, phone = "912345678", nif = "123456789")
        whenever(coachRepository.findById(id)).thenReturn(Optional.of(coach))
        whenever(coachRepository.save(any<Coach>())).thenAnswer { it.arguments[0] }

        val request = UpdateCoachRequest(
            fullName = "  Trimmed Name  ",
            phone = "",
            email = "  ",
            nif = null,
        )

        // When
        val result = coachService.updateCoach(id, request)

        // Then
        assertEquals("Trimmed Name", result.name)
        assertEquals(null, result.phone)
        assertEquals(null, result.email)
        assertEquals(null, result.nif)
    }

    @Test
    fun `Should throw NotFoundException when updating non-existent coach`() {
        // Given
        val unknownId = UUID.randomUUID()
        whenever(coachRepository.findById(unknownId)).thenReturn(Optional.empty())

        // When / Then
        assertThrows(NotFoundException::class.java) {
            coachService.updateCoach(unknownId, UpdateCoachRequest(fullName = "Name"))
        }
    }

    // --- deleteCoach ---

    @Test
    fun `Should wind down payments, delete the coach and only then release their login`() {
        val id = UUID.randomUUID()
        val coach = createCoach(id = id)
        whenever(coachRepository.findById(id)).thenReturn(Optional.of(coach))

        coachService.deleteCoach(id)

        val order = Mockito.inOrder(coachPaymentService, coachRepository, coachAccountService)
        order.verify(coachPaymentService).closeForDeletion(coach)
        order.verify(coachRepository).delete(coach)
        order.verify(coachAccountService).releaseForDeletion(coach)
    }

    @Test
    fun `Should delete the documents of a deleted coach`() {
        val id = UUID.randomUUID()
        val coach = createCoach(id = id)
        val photo = documentResponse(DocumentType.PHOTO)
        whenever(coachRepository.findById(id)).thenReturn(Optional.of(coach))
        whenever(documentService.getDocuments(EntityType.COACH, id)).thenReturn(listOf(photo))

        coachService.deleteCoach(id)

        verify(documentService).deleteDocumentAfterOwnerCommit(UUID.fromString(photo.id))
    }

    @Test
    fun `Should still delete the coach when their login cannot be released`() {
        val id = UUID.randomUUID()
        val coach = createCoach(id = id)
        whenever(coachRepository.findById(id)).thenReturn(Optional.of(coach))
        whenever(coachAccountService.releaseForDeletion(coach)).thenThrow(RuntimeException("cognito down"))

        coachService.deleteCoach(id)

        verify(coachRepository).delete(coach)
    }

    @Test
    fun `Should refuse to delete a coach who leads an activity and name it`() {
        val id = UUID.randomUUID()
        whenever(coachRepository.findById(id)).thenReturn(Optional.of(createCoach(id = id)))
        whenever(activityRepository.findByCoachId(id)).thenReturn(
            listOf(pt.adcca.model.Activity(
                sport = "Futsal", level = "Benjamins", season = "2026/27",
                price = java.math.BigDecimal.TEN, location = "Pavilhão",
            )),
        )

        val ex = assertThrows(ConflictException::class.java) { coachService.deleteCoach(id) }

        assertEquals(true, ex.message!!.contains("Futsal Benjamins (2026/27)"))
        assertEquals(true, ex.message!!.contains("desative-o"))
        Mockito.verify(coachAccountService, Mockito.never()).releaseForDeletion(any())
        Mockito.verify(coachRepository, Mockito.never()).delete(any<Coach>())
    }

    @Test
    fun `Should refuse to delete a coach with equipment orders and name the months`() {
        val id = UUID.randomUUID()
        whenever(coachRepository.findById(id)).thenReturn(Optional.of(createCoach(id = id)))
        whenever(equipmentOrderRepository.findByCoachId(id)).thenReturn(
            listOf(pt.adcca.model.EquipmentOrder(totalAmount = java.math.BigDecimal.TEN, billingMonth = "2026-10")),
        )

        val ex = assertThrows(ConflictException::class.java) { coachService.deleteCoach(id) }

        assertEquals(true, ex.message!!.contains("encomendas de equipamento (2026-10)"))
    }

    @Test
    fun `Should not let payments or team staff stop a deletion`() {
        val id = UUID.randomUUID()
        val coach = createCoach(id = id)
        whenever(coachRepository.findById(id)).thenReturn(Optional.of(coach))

        coachService.deleteCoach(id)

        Mockito.verify(coachRepository).delete(coach)
    }

    @Test
    fun `Should throw NotFoundException when deleting non-existent coach`() {
        val unknownId = UUID.randomUUID()
        whenever(coachRepository.findById(unknownId)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            coachService.deleteCoach(unknownId)
        }
    }

    @Test
    fun `Should tell the account service about an email change before applying it`() {
        val id = UUID.randomUUID()
        val coach = createCoach(id = id, email = "old@adcca.pt")
        whenever(coachRepository.findById(id)).thenReturn(Optional.of(coach))
        whenever(coachRepository.save(any<Coach>())).thenAnswer { it.arguments[0] }

        coachService.updateCoach(id, UpdateCoachRequest(fullName = "João Silva", email = "new@adcca.pt"))

        verify(coachAccountService).onEmailChanged(coach, "new@adcca.pt")
        assertEquals("new@adcca.pt", coach.email)
    }

    @Test
    fun `Should clear the licences and delete their documents when Futsal is dropped`() {
        val id = UUID.randomUUID()
        val coach = createCoach(id = id, sports = listOf("Futsal", "Xadrez")).apply {
            tptdNumber = "TPTD-1"
            tptdGrade = pt.adcca.model.TptdGrade.GRAU_II
            tptdValidity = LocalDate.of(2030, 1, 1)
            uefaGrade = pt.adcca.model.UefaGrade.B
        }
        val tptd = documentResponse(DocumentType.TPTD_CERTIFICATE)
        val uefa = documentResponse(DocumentType.UEFA_LICENSE)
        val declaration = documentResponse(DocumentType.LINK_DECLARATION)
        val cc = documentResponse(DocumentType.CITIZEN_CARD)
        whenever(coachRepository.findById(id)).thenReturn(Optional.of(coach))
        whenever(coachRepository.save(any<Coach>())).thenAnswer { it.arguments[0] }
        whenever(documentService.getDocuments(EntityType.COACH, id)).thenReturn(listOf(tptd, uefa, declaration, cc))

        coachService.updateCoach(
            id,
            UpdateCoachRequest(
                fullName = "João Silva",
                sports = listOf("Xadrez"),
                tptdNumber = "TPTD-1",
                tptdGrade = pt.adcca.model.TptdGrade.GRAU_II,
                tptdValidity = LocalDate.of(2030, 1, 1),
            ),
        )

        assertEquals(null, coach.tptdNumber)
        assertEquals(null, coach.tptdGrade)
        assertEquals(null, coach.tptdValidity)
        assertEquals(null, coach.uefaGrade)
        verify(documentService).deleteDocument(UUID.fromString(tptd.id))
        verify(documentService).deleteDocument(UUID.fromString(uefa.id))
        verify(documentService).deleteDocument(UUID.fromString(declaration.id))
        Mockito.verify(documentService, Mockito.never()).deleteDocument(UUID.fromString(cc.id))
    }

    @Test
    fun `Should delete only the security documents when someone stops being a Gestor de Seguranca`() {
        val id = UUID.randomUUID()
        val coach = createCoach(id = id).apply { securityManager = true }
        val diploma = documentResponse(DocumentType.SBV_DIPLOMA)
        val course = documentResponse(DocumentType.SECURITY_COURSE)
        val cc = documentResponse(DocumentType.CITIZEN_CARD)
        whenever(coachRepository.findById(id)).thenReturn(Optional.of(coach))
        whenever(coachRepository.save(any<Coach>())).thenAnswer { it.arguments[0] }
        whenever(documentService.getDocuments(EntityType.COACH, id)).thenReturn(listOf(diploma, course, cc))

        coachService.updateCoach(id, UpdateCoachRequest(fullName = "João Silva", securityManager = false))

        assertEquals(false, coach.securityManager)
        verify(documentService).deleteDocument(UUID.fromString(diploma.id))
        verify(documentService).deleteDocument(UUID.fromString(course.id))
        Mockito.verify(documentService, Mockito.never()).deleteDocument(UUID.fromString(cc.id))
    }

    @Test
    fun `Should keep a Gestor de Seguranca and their documents when the flag is left out or a coach becomes staff`() {
        val id = UUID.randomUUID()
        val coach = createCoach(id = id).apply { securityManager = true }
        val diploma = documentResponse(DocumentType.SBV_DIPLOMA)
        whenever(coachRepository.findById(id)).thenReturn(Optional.of(coach))
        whenever(coachRepository.save(any<Coach>())).thenAnswer { it.arguments[0] }
        whenever(documentService.getDocuments(EntityType.COACH, id)).thenReturn(listOf(diploma))

        coachService.updateCoach(
            id,
            UpdateCoachRequest(
                fullName = "João Silva",
                kind = CoachKind.STAFF,
                staffRoles = listOf(StaffFunctionRequest(StaffFunction.DELEGADO)),
            ),
        )

        assertEquals(true, coach.securityManager)
        Mockito.verify(documentService, Mockito.never()).deleteDocument(UUID.fromString(diploma.id))
    }

    @Test
    fun `Should keep the licences of a coach who still has Futsal`() {
        val id = UUID.randomUUID()
        val coach = createCoach(id = id)
        whenever(coachRepository.findById(id)).thenReturn(Optional.of(coach))
        whenever(coachRepository.save(any<Coach>())).thenAnswer { it.arguments[0] }

        coachService.updateCoach(
            id,
            UpdateCoachRequest(fullName = "João Silva", sports = listOf("Futsal"), tptdNumber = "TPTD-1"),
        )

        assertEquals("TPTD-1", coach.tptdNumber)
        Mockito.verify(documentService, Mockito.never()).deleteDocument(any())
    }

    @Test
    fun `Should clear the licences and delete their documents when a futsal coach becomes staff`() {
        val id = UUID.randomUUID()
        val coach = createCoach(id = id).apply {
            tptdNumber = "TPTD-1"
            uefaGrade = pt.adcca.model.UefaGrade.B
        }
        val uefa = documentResponse(DocumentType.UEFA_LICENSE)
        whenever(coachRepository.findById(id)).thenReturn(Optional.of(coach))
        whenever(coachRepository.save(any<Coach>())).thenAnswer { it.arguments[0] }
        whenever(documentService.getDocuments(EntityType.COACH, id)).thenReturn(listOf(uefa))

        coachService.updateCoach(
            id,
            UpdateCoachRequest(
                fullName = "João Silva",
                sports = listOf("Futsal"),
                kind = CoachKind.STAFF,
                staffRoles = listOf(StaffFunctionRequest(StaffFunction.DELEGADO)),
                tptdNumber = "TPTD-1",
            ),
        )

        assertEquals(null, coach.tptdNumber)
        assertEquals(null, coach.uefaGrade)
        verify(documentService).deleteDocument(UUID.fromString(uefa.id))
    }

    @Test
    fun `Should release the login and set the roles when a coach becomes staff`() {
        val id = UUID.randomUUID()
        val coach = createCoach(id = id).apply { cognitoSub = "sub-1" }
        val roles = listOf(StaffFunctionRequest(StaffFunction.DELEGADO))
        whenever(coachRepository.findById(id)).thenReturn(Optional.of(coach))
        whenever(coachRepository.save(any<Coach>())).thenAnswer { it.arguments[0] }

        val result = coachService.updateCoach(
            id,
            UpdateCoachRequest(fullName = "João Silva", kind = CoachKind.STAFF, staffRoles = roles),
        )

        assertEquals(CoachKind.STAFF, result.kind)
        val order = Mockito.inOrder(staffRoleService, coachAccountService)
        order.verify(staffRoleService).replace(coach, roles)
        order.verify(coachAccountService).releaseForStaff(coach)
        Mockito.verify(staffRoleService, Mockito.times(1)).replace(any(), any())
    }

    @Test
    fun `Should refuse to make the head coach of an activity staff`() {
        val id = UUID.randomUUID()
        val coach = createCoach(id = id)
        whenever(coachRepository.findById(id)).thenReturn(Optional.of(coach))
        whenever(activityRepository.existsByCoachId(id)).thenReturn(true)

        assertThrows(ConflictException::class.java) {
            coachService.updateCoach(
                id,
                UpdateCoachRequest(
                    fullName = "João Silva",
                    kind = CoachKind.STAFF,
                    staffRoles = listOf(StaffFunctionRequest(StaffFunction.DELEGADO)),
                ),
            )
        }
        Mockito.verify(coachAccountService, Mockito.never()).releaseForStaff(any())
        assertEquals(CoachKind.COACH, coach.kind)
    }

    @Test
    fun `Should drop the roles and leave the invite to the admin when staff becomes a coach`() {
        val id = UUID.randomUUID()
        val coach = createCoach(id = id).apply { kind = CoachKind.STAFF }
        whenever(coachRepository.findById(id)).thenReturn(Optional.of(coach))
        whenever(coachRepository.save(any<Coach>())).thenAnswer { it.arguments[0] }

        val result = coachService.updateCoach(id, UpdateCoachRequest(fullName = "João Silva", kind = CoachKind.COACH))

        assertEquals(CoachKind.COACH, result.kind)
        verify(staffRoleService).clear(coach)
        Mockito.verify(coachAccountService, Mockito.never()).releaseForStaff(any())
        assertEquals(null, coach.cognitoSub)
    }
}
