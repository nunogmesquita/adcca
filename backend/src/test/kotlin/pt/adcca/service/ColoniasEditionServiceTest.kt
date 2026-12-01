package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.error.NotFoundException
import pt.adcca.model.ColoniasEdition
import pt.adcca.repository.ColoniasEditionRepository
import pt.adcca.repository.ColoniasEnrollmentRepository

@ExtendWith(MockitoExtension::class)
class ColoniasEditionServiceTest {

    @Mock
    private lateinit var enrollmentRepository: ColoniasEnrollmentRepository

    @InjectMocks
    private lateinit var service: ColoniasEditionService

    @Mock
    private lateinit var editionRepository: ColoniasEditionRepository

    @Mock
    private lateinit var waitlistPromotionService: WaitlistPromotionService

    private fun createEdition(open: Boolean = true, maxCapacity: Int = 45): ColoniasEdition {
        val edition = ColoniasEdition(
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

    @Test
    fun `closeEdition sets isOpen false`() {
        val edition = createEdition(open = true)
        whenever(editionRepository.findById(edition.id!!)).thenReturn(Optional.of(edition))
        whenever(editionRepository.save(any<ColoniasEdition>())).thenAnswer { it.arguments[0] }

        val result = service.closeEdition(edition.id!!)

        assertFalse(result.isOpen)
    }

    @Test
    fun `openEdition sets isOpen true`() {
        val edition = createEdition(open = false)
        whenever(editionRepository.findById(edition.id!!)).thenReturn(Optional.of(edition))
        whenever(editionRepository.save(any<ColoniasEdition>())).thenAnswer { it.arguments[0] }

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

    private fun update(edition: ColoniasEdition, start: LocalDate) = service.updateEdition(
        editionId = edition.id!!,
        name = edition.name,
        startDate = start,
        endDate = start.plusDays(4),
        season = edition.season,
        price = edition.price,
        maxCapacity = edition.maxCapacity,
        observations = null,
    )

    @Test
    fun `an edition with places can move within its month, not to another`() {
        val edition = createEdition()
        val place = org.mockito.Mockito.mock(pt.adcca.model.ColoniasEnrollment::class.java)
        whenever(place.status).thenReturn(pt.adcca.model.ColoniasEnrollmentStatus.PENDING)
        whenever(editionRepository.findById(edition.id!!)).thenReturn(Optional.of(edition))
        whenever(enrollmentRepository.findByEditionId(edition.id!!)).thenReturn(listOf(place))
        whenever(editionRepository.save(any<ColoniasEdition>())).thenAnswer { it.arguments[0] }

        val sameMonth = edition.startDate.withDayOfMonth(1).plusDays(9)
        update(edition, sameMonth)

        assertThrows(pt.adcca.error.BadRequestException::class.java) {
            update(edition, edition.startDate.plusMonths(1))
        }
    }
}
