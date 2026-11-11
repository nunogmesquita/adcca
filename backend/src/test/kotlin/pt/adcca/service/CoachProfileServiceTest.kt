package pt.adcca.service

import java.time.LocalDate
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.Mockito
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.anyOrNull
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.controller.dto.RequestCoachUploadRequest
import pt.adcca.controller.dto.UpdateCoachProfileRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.ForbiddenException
import pt.adcca.model.Coach
import pt.adcca.model.TptdGrade
import pt.adcca.model.UefaGrade
import pt.adcca.model.SportEntity
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.SportRepository
import pt.adcca.repository.TeamRepository

@ExtendWith(MockitoExtension::class)
class CoachProfileServiceTest {

    @Mock
    private lateinit var coachRepository: CoachRepository

    @Mock
    private lateinit var coachService: CoachService

    @Mock
    private lateinit var documentService: DocumentService

    @Mock
    private lateinit var sportRepository: SportRepository

    @Mock
    private lateinit var teamRepository: TeamRepository

    @Mock
    private lateinit var seasonRepository: SeasonRepository

    @Mock
    private lateinit var citizenCardValidityService: CitizenCardValidityService

    @InjectMocks
    private lateinit var service: CoachProfileService

    private val id = UUID.randomUUID()

    private fun coach(phone: String? = null, birthDate: LocalDate? = null) =
        Coach(name = "Rita Costa", fullName = "Rita Costa", email = "rita@adcca.pt").apply {
            this.id = this@CoachProfileServiceTest.id
            this.phone = phone
            this.birthDate = birthDate
        }

    private fun stub(coach: Coach) {
        whenever(coachRepository.findById(id)).thenReturn(Optional.of(coach))
        // Not every test gets as far as saving or listing documents.
        Mockito.lenient().`when`(coachRepository.save(any<Coach>())).thenAnswer { it.arguments[0] }
        Mockito.lenient().`when`(documentService.getDocuments(EntityType.COACH, id)).thenReturn(emptyList())
        Mockito.lenient().`when`(sportRepository.findAll())
            .thenReturn(listOf(SportEntity("Xadrez"), SportEntity("Futsal")))
    }

    private fun request(complete: Boolean? = null, phone: String? = "912345678", birthDate: LocalDate? = LocalDate.of(1990, 5, 1)) =
        UpdateCoachProfileRequest(
            fullName = " Rita  da Costa ",
            birthDate = birthDate,
            phone = phone,
            nif = "123456789",
            sports = listOf("Futsal"),
            tptdNumber = " TPTD-1 ",
            tptdGrade = TptdGrade.GRAU_III,
            uefaGrade = UefaGrade.B,
            complete = complete,
        )

    @Test
    fun `the first look at the profile activates the account, later looks do not touch it`() {
        val coach = coach()
        stub(coach)

        service.get(id)
        val activatedAt = coach.activatedAt
        service.get(id)

        assertNotNull(activatedAt)
        assertEquals(activatedAt, coach.activatedAt)
        verify(coachRepository, Mockito.times(1)).save(any<Coach>())
    }

    @Test
    fun `the profile never shows pay, kind or account state and says what is missing`() {
        stub(coach())

        val profile = service.get(id)

        assertEquals("rita@adcca.pt", profile.email)
        assertEquals(listOf("phone", "birthDate"), profile.missingFields)
        assertEquals(listOf("Futsal", "Xadrez"), profile.availableSports)
        assertFalse(profile.profileComplete)
    }

    @Test
    fun `saving updates what the coach may edit, trims it and keeps the email and pay`() {
        val coach = coach().apply { monthlyPayment = java.math.BigDecimal("500.00") }
        stub(coach)

        val profile = service.update(id, request())

        assertEquals("Rita", coach.givenName)
        assertEquals("Costa", coach.familyName)
        assertEquals("Rita da Costa", coach.fullName)
        assertEquals("Rita Costa", coach.name)
        assertEquals("TPTD-1", coach.tptdNumber)
        assertEquals(TptdGrade.GRAU_III, coach.tptdGrade)
        assertEquals(UefaGrade.B, coach.uefaGrade)
        assertEquals("rita@adcca.pt", coach.email)
        assertEquals(java.math.BigDecimal("500.00"), coach.monthlyPayment)
        assertEquals(emptyList<String>(), profile.missingFields)
        assertNull(coach.profileCompletedAt)
        verify(coachService).validateSports(listOf("Futsal"))
    }

    @Test
    fun `a coach sees but cannot change whether they are a Gestor de Seguranca`() {
        stub(coach().apply { securityManager = true })

        val saved = service.update(id, request())

        assertEquals(true, saved.securityManager)
    }

    @Test
    fun `finishing the welcome steps marks the profile complete once`() {
        val coach = coach()
        stub(coach)

        val first = service.update(id, request(complete = true))
        val completedAt = coach.profileCompletedAt
        service.update(id, request(complete = true))

        assertTrue(first.profileComplete)
        assertNotNull(completedAt)
        assertEquals(completedAt, coach.profileCompletedAt)
    }

    @Test
    fun `finishing is refused while the phone or birth date is missing`() {
        val coach = coach()
        stub(coach)

        val ex = assertThrows<BadRequestException> { service.update(id, request(complete = true, phone = null, birthDate = null)) }

        assertTrue(ex.message!!.contains("phone, birthDate"))
        assertNull(coach.profileCompletedAt)
        verify(coachRepository, never()).save(any<Coach>())
    }

    @Test
    fun `an upload is always for the coach's own record`() {
        stub(coach())
        val expected = pt.adcca.controller.dto.UploadUrlResponse("d", "https://s3/x", 900)
        whenever(
            documentService.requestUpload(
                EntityType.COACH,
                id,
                DocumentType.PHOTO,
                "me.jpg",
                "image/jpeg",
                1000L,
                false,
                null,
            ),
        ).thenReturn(expected)

        val result = service.requestUpload(id, RequestCoachUploadRequest("PHOTO", "me.jpg", "image/jpeg", 1000))

        assertEquals(expected, result)
    }

    @Test
    fun `a coach can confirm only their own documents`() {
        val docId = UUID.randomUUID()
        whenever(documentService.entityIdOf(docId)).thenReturn(UUID.randomUUID())

        assertThrows<ForbiddenException> { service.confirmUpload(id, docId) }

        verify(citizenCardValidityService, never()).confirmUpload(any(), anyOrNull())
    }

    @Test
    fun `a coach confirming their new card sends its expiry date on`() {
        val docId = UUID.randomUUID()
        val expiry = LocalDate.now().plusYears(5)
        whenever(documentService.entityIdOf(docId)).thenReturn(id)

        service.confirmUpload(id, docId, expiry)

        verify(citizenCardValidityService).confirmUpload(docId, expiry)
    }
}
