package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Athlete
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.MeasurementKind
import pt.adcca.model.enums.MeasurementSource
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteMeasurementRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.ParentRepository

/** Height and weight have one history, and the athlete's record shows the latest reading. */
class AthleteMeasurementIT : IntegrationTestBase() {

    @Autowired private lateinit var service: AthleteMeasurementService
    @Autowired private lateinit var measurementRepository: AthleteMeasurementRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var parentRepository: ParentRepository

    private lateinit var athlete: Athlete

    @BeforeEach
    fun seed() {
        val parent = parentRepository.save(
            Parent(name = "Pai", email = "m-${System.nanoTime()}@x.pt", relation = ParentRelation.PAI, nif = "999999990"),
        )
        athlete = athleteRepository.save(
            Athlete(name = "Atleta", birthDate = LocalDate.of(2013, 3, 1), gender = Gender.M, parent = parent),
        )
    }

    private fun reload() = athleteRepository.findById(athlete.id!!).get()

    private fun history(kind: MeasurementKind) =
        measurementRepository.findByAthleteIdAndKindOrderByMeasuredOnDescCreatedAtDesc(athlete.id!!, kind)

    @Test
    fun `a coach reading becomes what the athlete record shows`() {
        service.record(reload(), MeasurementKind.WEIGHT, BigDecimal(48), LocalDate.of(2026, 10, 1), MeasurementSource.COACH, null)
        assertEquals(48, reload().weight)
        service.record(reload(), MeasurementKind.HEIGHT, BigDecimal(158), LocalDate.of(2026, 10, 1), MeasurementSource.COACH, null)
        assertEquals(158, reload().height)
    }

    @Test
    fun `an older reading does not replace a newer one`() {
        service.record(reload(), MeasurementKind.WEIGHT, BigDecimal(50), LocalDate.of(2026, 10, 10), MeasurementSource.COACH, null)
        service.record(reload(), MeasurementKind.WEIGHT, BigDecimal(45), LocalDate.of(2026, 9, 1), MeasurementSource.COACH, null)
        assertEquals(50, reload().weight)
        assertEquals(listOf(50, 45), history(MeasurementKind.WEIGHT).map { it.value.toInt() })
    }

    @Test
    fun `typing a new weight on a form adds a reading once`() {
        athleteRepository.save(reload().apply { weight = 52 })
        service.reconcile(reload())
        service.reconcile(reload())
        val history = history(MeasurementKind.WEIGHT)
        assertEquals(listOf(52), history.map { it.value.toInt() })
        assertEquals(MeasurementSource.ENROLLMENT, history.single().source)
        assertEquals(0, history(MeasurementKind.HEIGHT).size)

        athleteRepository.save(reload().apply { weight = 53 })
        service.reconcile(reload())
        assertEquals(listOf(53, 52), history(MeasurementKind.WEIGHT).map { it.value.toInt() })
    }

    @Test
    fun `a form that agrees with the latest reading adds nothing`() {
        service.record(reload(), MeasurementKind.HEIGHT, BigDecimal(160), LocalDate.of(2026, 10, 1), MeasurementSource.COACH, null)
        service.reconcile(reload())
        assertEquals(1, history(MeasurementKind.HEIGHT).size)
    }
}
