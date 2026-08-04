package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.Spy
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
import pt.adcca.model.ColoniaEdition
import pt.adcca.model.ColoniaEnrollment
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.ColoniaEditionRepository
import pt.adcca.repository.ColoniaEnrollmentRepository
import pt.adcca.repository.ParentRepository
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.Optional
import java.util.UUID

@ExtendWith(MockitoExtension::class)
class ColoniaServiceTest {

    @InjectMocks
    private lateinit var service: ColoniaService

    @Mock
    private lateinit var editionRepository: ColoniaEditionRepository

    @Mock
    private lateinit var enrollmentRepository: ColoniaEnrollmentRepository

    @Mock
    private lateinit var parentRepository: ParentRepository

    @Mock
    private lateinit var athleteRepository: AthleteRepository

    @Mock
    private lateinit var emailService: EmailService

    @Spy
    private var capacityHelper: EditionCapacityHelper = EditionCapacityHelper()

    private fun createEdition(open: Boolean = true, maxCapacity: Int = 45): ColoniaEdition {
        val edition = ColoniaEdition(
            name = "Colónias 2026",
            startDate = LocalDate.of(2026, 7, 20),
            endDate = LocalDate.of(2026, 7, 24),
            season = "2026/2027",
            price = BigDecimal("130.00"),
            maxCapacity = maxCapacity,
            isOpen = open,
        )
        edition.id = UUID.randomUUID()
        edition.createdAt = Instant.now()
        edition.updatedAt = Instant.now()
        return edition
    }

    private fun createParent(): Parent {
        val parent = Parent(name = "Maria", email = "maria@test.com", relation = ParentRelation.MAE)
        parent.id = UUID.randomUUID()
        parent.createdAt = Instant.now()
        parent.updatedAt = Instant.now()
        return parent
    }

    @Test
    fun `enroll creates enrollment with edition price`() {
        val edition = createEdition()
        val parent = createParent()

        whenever(editionRepository.findById(edition.id!!)).thenReturn(Optional.of(edition))
        whenever(enrollmentRepository.countByEditionId(edition.id!!)).thenReturn(10L, 11L)
        whenever(parentRepository.findById(parent.id!!)).thenReturn(Optional.of(parent))
        whenever(enrollmentRepository.save(any<ColoniaEnrollment>())).thenAnswer { it.arguments[0] }

        val result = service.enroll(
            editionId = edition.id!!,
            parentId = parent.id!!,
            athleteId = null,
            childName = "João",
            childBirthDate = LocalDate.of(2016, 3, 15),
            schoolYear = "ANO_4",
            observations = null,
        )

        assertEquals(BigDecimal("130.00"), result.amount)
        assertEquals("2026-07", result.billingMonth)
        assertEquals("João", result.childName)
        assertEquals("ANO_4", result.schoolYear)
    }

    @Test
    fun `enroll throws when edition closed`() {
        val edition = createEdition(open = false)
        whenever(editionRepository.findById(edition.id!!)).thenReturn(Optional.of(edition))

        assertThrows(BadRequestException::class.java) {
            service.enroll(
                editionId = edition.id!!,
                parentId = UUID.randomUUID(),
                athleteId = null,
                childName = "Test",
                childBirthDate = LocalDate.of(2016, 1, 1),
                schoolYear = null,
                observations = null,
            )
        }
    }

    @Test
    fun `enroll throws and closes edition when capacity reached`() {
        val edition = createEdition(maxCapacity = 5)
        whenever(editionRepository.findById(edition.id!!)).thenReturn(Optional.of(edition))
        whenever(enrollmentRepository.countByEditionId(edition.id!!)).thenReturn(5L)
        whenever(editionRepository.save(any<ColoniaEdition>())).thenAnswer { it.arguments[0] }

        assertThrows(BadRequestException::class.java) {
            service.enroll(
                editionId = edition.id!!,
                parentId = UUID.randomUUID(),
                athleteId = null,
                childName = "Test",
                childBirthDate = LocalDate.of(2016, 1, 1),
                schoolYear = null,
                observations = null,
            )
        }

        assertFalse(edition.isOpen)
    }

    @Test
    fun `enroll auto-closes when capacity reached after save`() {
        val edition = createEdition(maxCapacity = 2)
        val parent = createParent()

        whenever(editionRepository.findById(edition.id!!)).thenReturn(Optional.of(edition))
        whenever(enrollmentRepository.countByEditionId(edition.id!!)).thenReturn(1L, 2L)
        whenever(parentRepository.findById(parent.id!!)).thenReturn(Optional.of(parent))
        whenever(enrollmentRepository.save(any<ColoniaEnrollment>())).thenAnswer { it.arguments[0] }
        whenever(editionRepository.save(any<ColoniaEdition>())).thenAnswer { it.arguments[0] }

        service.enroll(
            editionId = edition.id!!,
            parentId = parent.id!!,
            athleteId = null,
            childName = "Last",
            childBirthDate = LocalDate.of(2016, 5, 5),
            schoolYear = "ANO_3",
            observations = null,
        )

        assertFalse(edition.isOpen)
        verify(editionRepository).save(edition)
    }

    @Test
    fun `closeEdition sets isOpen false`() {
        val edition = createEdition(open = true)
        whenever(editionRepository.findById(edition.id!!)).thenReturn(Optional.of(edition))
        whenever(editionRepository.save(any<ColoniaEdition>())).thenAnswer { it.arguments[0] }

        val result = service.closeEdition(edition.id!!)

        assertFalse(result.isOpen)
    }

    @Test
    fun `openEdition sets isOpen true`() {
        val edition = createEdition(open = false)
        whenever(editionRepository.findById(edition.id!!)).thenReturn(Optional.of(edition))
        whenever(editionRepository.save(any<ColoniaEdition>())).thenAnswer { it.arguments[0] }

        val result = service.openEdition(edition.id!!)

        assertTrue(result.isOpen)
    }

    @Test
    fun `deleteEdition throws when not found`() {
        val id = UUID.randomUUID()
        whenever(editionRepository.existsById(id)).thenReturn(false)

        assertThrows(NotFoundException::class.java) { service.deleteEdition(id) }
    }

    @Test
    fun `deleteEdition removes edition`() {
        val id = UUID.randomUUID()
        whenever(editionRepository.existsById(id)).thenReturn(true)

        service.deleteEdition(id)

        verify(editionRepository).deleteById(id)
    }
}
