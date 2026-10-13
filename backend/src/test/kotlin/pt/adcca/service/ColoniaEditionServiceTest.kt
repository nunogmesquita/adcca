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
import pt.adcca.model.ColoniaEdition
import pt.adcca.repository.ColoniaEditionRepository
import pt.adcca.repository.ColoniaEnrollmentRepository

@ExtendWith(MockitoExtension::class)
class ColoniaEditionServiceTest {

    @Mock
    private lateinit var enrollmentRepository: ColoniaEnrollmentRepository

    @InjectMocks
    private lateinit var service: ColoniaEditionService

    @Mock
    private lateinit var editionRepository: ColoniaEditionRepository

    @Mock
    private lateinit var waitlistPromotionService: WaitlistPromotionService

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
