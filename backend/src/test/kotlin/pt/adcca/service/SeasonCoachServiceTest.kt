package pt.adcca.service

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
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.error.NotFoundException
import pt.adcca.model.Coach
import pt.adcca.model.Season
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.SeasonRepository

@ExtendWith(MockitoExtension::class)
class SeasonCoachServiceTest {

    @InjectMocks
    private lateinit var service: SeasonCoachService

    @Mock
    private lateinit var seasonRepository: SeasonRepository

    @Mock
    private lateinit var coachRepository: CoachRepository

    private fun coach(id: UUID = UUID.randomUUID(), name: String = "Coach"): Coach {
        val c = Coach(name = name, sports = listOf("Futsal"))
        c.id = id
        return c
    }

    private fun season(id: UUID = UUID.randomUUID(), name: String = "2025/2026"): Season {
        val s = Season(name = name)
        s.id = id
        return s
    }

    @Test
    fun `Should list assigned coaches sorted by name`() {
        val seasonId = UUID.randomUUID()
        val s = season(seasonId)
        s.coaches.add(coach(name = "Zeca"))
        s.coaches.add(coach(name = "Ana"))
        whenever(seasonRepository.findById(seasonId)).thenReturn(Optional.of(s))

        val result = service.listCoaches(seasonId)

        assertEquals(listOf("Ana", "Zeca"), result.map { it.name })
    }

    @Test
    fun `Should assign a coach to a season`() {
        val seasonId = UUID.randomUUID()
        val coachId = UUID.randomUUID()
        val s = season(seasonId)
        whenever(seasonRepository.findById(seasonId)).thenReturn(Optional.of(s))
        whenever(coachRepository.findById(coachId)).thenReturn(Optional.of(coach(coachId, "Bruno")))
        whenever(seasonRepository.save(any<Season>())).thenAnswer { it.arguments[0] }

        val result = service.assignCoach(seasonId, coachId)

        assertTrue(s.coaches.any { it.id == coachId })
        assertEquals(1, result.size)
        assertEquals("Bruno", result.first().name)
        verify(seasonRepository).save(s)
    }

    @Test
    fun `Should be idempotent when assigning an already-assigned coach`() {
        val seasonId = UUID.randomUUID()
        val coachId = UUID.randomUUID()
        val existing = coach(coachId, "Bruno")
        val s = season(seasonId)
        s.coaches.add(existing)
        whenever(seasonRepository.findById(seasonId)).thenReturn(Optional.of(s))
        whenever(coachRepository.findById(coachId)).thenReturn(Optional.of(existing))
        whenever(seasonRepository.save(any<Season>())).thenAnswer { it.arguments[0] }

        val result = service.assignCoach(seasonId, coachId)

        assertEquals(1, s.coaches.size)
        assertEquals(1, result.size)
    }

    @Test
    fun `Should unassign a coach from a season`() {
        val seasonId = UUID.randomUUID()
        val coachId = UUID.randomUUID()
        val s = season(seasonId)
        s.coaches.add(coach(coachId, "Bruno"))
        whenever(seasonRepository.findById(seasonId)).thenReturn(Optional.of(s))
        whenever(seasonRepository.save(any<Season>())).thenAnswer { it.arguments[0] }

        service.unassignCoach(seasonId, coachId)

        assertFalse(s.coaches.any { it.id == coachId })
        verify(seasonRepository).save(s)
    }

    @Test
    fun `Should be idempotent and not save when unassigning a non-member`() {
        val seasonId = UUID.randomUUID()
        val s = season(seasonId)
        whenever(seasonRepository.findById(seasonId)).thenReturn(Optional.of(s))

        service.unassignCoach(seasonId, UUID.randomUUID())

        verify(seasonRepository, never()).save(any<Season>())
    }

    @Test
    fun `Should throw when assigning to a non-existent season`() {
        val seasonId = UUID.randomUUID()
        whenever(seasonRepository.findById(seasonId)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.assignCoach(seasonId, UUID.randomUUID())
        }
    }

    @Test
    fun `Should throw when assigning a non-existent coach`() {
        val seasonId = UUID.randomUUID()
        val coachId = UUID.randomUUID()
        whenever(seasonRepository.findById(seasonId)).thenReturn(Optional.of(season(seasonId)))
        whenever(coachRepository.findById(coachId)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.assignCoach(seasonId, coachId)
        }
    }
}
