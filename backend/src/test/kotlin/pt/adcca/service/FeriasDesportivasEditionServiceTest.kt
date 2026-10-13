package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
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
import pt.adcca.model.FeriasDesportivasEdition
import pt.adcca.model.FeriasDesportivasType
import pt.adcca.model.PriceTierUnit
import pt.adcca.repository.FeriasDesportivasEditionRepository
import pt.adcca.repository.FeriasDesportivasEnrollmentRepository

@ExtendWith(MockitoExtension::class)
class FeriasDesportivasEditionServiceTest {

    @Mock
    private lateinit var enrollmentRepository: FeriasDesportivasEnrollmentRepository

    @InjectMocks
    private lateinit var service: FeriasDesportivasEditionService

    @Mock
    private lateinit var editionRepository: FeriasDesportivasEditionRepository

    @Mock
    private lateinit var waitlistPromotionService: WaitlistPromotionService

    @Test
    fun `createEdition saves edition with tiers`() {
        whenever(editionRepository.save(any<FeriasDesportivasEdition>())).thenAnswer { it.arguments[0] }

        val result = service.createEdition(
            name = "Férias Verão",
            type = FeriasDesportivasType.SUMMER,
            startDate = LocalDate.of(2026, 7, 1),
            endDate = LocalDate.of(2026, 7, 15),
            season = "2025/2026",
            observations = "Notas",
            maxCapacity = 30,
            tiers = listOf(
                PriceTierInput("1 Dia", BigDecimal("25.00"), BigDecimal("30.00"), PriceTierUnit.DAY),
                PriceTierInput("1 Semana", BigDecimal("90.00"), BigDecimal("110.00"), PriceTierUnit.WEEK),
            ),
        )

        assertEquals("Férias Verão", result.name)
        assertEquals(FeriasDesportivasType.SUMMER, result.type)
        assertEquals(2, result.priceTiers.size)
        assertEquals(30, result.maxCapacity)
        assertTrue(result.isOpen)
        verify(editionRepository).save(any<FeriasDesportivasEdition>())
    }

    @Test
    fun `createEdition supports all four edition types`() {
        whenever(editionRepository.save(any<FeriasDesportivasEdition>())).thenAnswer { it.arguments[0] }

        val types = listOf(
            Triple(FeriasDesportivasType.SEPTEMBER, "Férias Setembro", LocalDate.of(2026, 9, 1) to LocalDate.of(2026, 9, 12)),
            Triple(FeriasDesportivasType.CHRISTMAS, "Férias Natal", LocalDate.of(2026, 12, 20) to LocalDate.of(2027, 1, 3)),
            Triple(FeriasDesportivasType.EASTER, "Férias Páscoa", LocalDate.of(2027, 4, 7) to LocalDate.of(2027, 4, 18)),
            Triple(FeriasDesportivasType.SUMMER, "Férias Verão", LocalDate.of(2027, 7, 1) to LocalDate.of(2027, 7, 31)),
        )

        for ((type, name, dates) in types) {
            val result = service.createEdition(
                name = name,
                type = type,
                startDate = dates.first,
                endDate = dates.second,
                season = "2026/2027",
                observations = null,
                maxCapacity = null,
                tiers = listOf(PriceTierInput("1 Dia", BigDecimal("20.00"), BigDecimal("25.00"), PriceTierUnit.DAY)),
            )
            assertEquals(type, result.type)
            assertEquals(name, result.name)
        }
    }

    @Test
    fun `closeEdition sets isOpen to false`() {
        val edition = FeriasDesportivasEdition(
            name = "Test", type = FeriasDesportivasType.SUMMER,
            startDate = LocalDate.of(2026, 7, 1), endDate = LocalDate.of(2026, 7, 15),
            season = "2025/2026", isOpen = true,
        )
        edition.id = UUID.randomUUID()
        edition.createdAt = Instant.now()
        edition.updatedAt = Instant.now()

        whenever(editionRepository.findById(edition.id!!)).thenReturn(Optional.of(edition))
        whenever(editionRepository.save(any<FeriasDesportivasEdition>())).thenAnswer { it.arguments[0] }

        val result = service.closeEdition(edition.id!!)

        assertFalse(result.isOpen)
    }

    @Test
    fun `openEdition sets isOpen to true`() {
        val edition = FeriasDesportivasEdition(
            name = "Test", type = FeriasDesportivasType.SEPTEMBER,
            startDate = LocalDate.of(2026, 9, 1), endDate = LocalDate.of(2026, 9, 11),
            season = "2026/2027", isOpen = false,
        )
        edition.id = UUID.randomUUID()
        edition.createdAt = Instant.now()
        edition.updatedAt = Instant.now()

        whenever(editionRepository.findById(edition.id!!)).thenReturn(Optional.of(edition))
        whenever(editionRepository.save(any<FeriasDesportivasEdition>())).thenAnswer { it.arguments[0] }

        val result = service.openEdition(edition.id!!)

        assertTrue(result.isOpen)
    }

    @Test
    fun `deleteEdition throws when not found`() {
        val id = UUID.randomUUID()
        whenever(editionRepository.existsById(id)).thenReturn(false)

        assertThrows(NotFoundException::class.java) {
            service.deleteEdition(id)
        }
    }

    @Test
    fun `deleteEdition removes edition`() {
        val id = UUID.randomUUID()
        whenever(editionRepository.existsById(id)).thenReturn(true)

        service.deleteEdition(id)

        verify(editionRepository).deleteById(id)
    }

    @Test
    fun `listBySeasonAndType delegates to repository`() {
        val expected = listOf(
            FeriasDesportivasEdition(
                name = "Natal 2026", type = FeriasDesportivasType.CHRISTMAS,
                startDate = LocalDate.of(2026, 12, 20), endDate = LocalDate.of(2027, 1, 3),
                season = "2026/2027",
            ),
        )
        whenever(editionRepository.findBySeasonAndType("2026/2027", FeriasDesportivasType.CHRISTMAS))
            .thenReturn(expected)

        val result = service.listBySeasonAndType("2026/2027", FeriasDesportivasType.CHRISTMAS)

        assertEquals(1, result.size)
        assertEquals("Natal 2026", result[0].name)
        assertEquals(FeriasDesportivasType.CHRISTMAS, result[0].type)
        verify(editionRepository).findBySeasonAndType("2026/2027", FeriasDesportivasType.CHRISTMAS)
    }
}
