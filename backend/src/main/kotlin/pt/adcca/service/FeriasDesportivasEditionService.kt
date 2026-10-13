package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.FeriasDesportivasDailyProgram
import pt.adcca.model.FeriasDesportivasEdition
import pt.adcca.model.FeriasDesportivasPriceTier
import pt.adcca.model.FeriasDesportivasType
import pt.adcca.model.PriceTierUnit
import pt.adcca.repository.FeriasDesportivasEditionRepository
import pt.adcca.repository.FeriasDesportivasEnrollmentRepository

@Service
class FeriasDesportivasEditionService(
    private val enrollmentRepository: FeriasDesportivasEnrollmentRepository,
    private val editionRepository: FeriasDesportivasEditionRepository,
    private val waitlistPromotionService: WaitlistPromotionService,
) {

    @Transactional
    fun createEdition(
        name: String,
        type: FeriasDesportivasType,
        startDate: LocalDate,
        endDate: LocalDate,
        season: String,
        observations: String?,
        maxCapacity: Int?,
        tiers: List<PriceTierInput>,
        pricePerDayAthlete: BigDecimal? = null,
        pricePerDayNonAthlete: BigDecimal? = null,
        pricePerWeekAthlete: BigDecimal? = null,
        pricePerWeekNonAthlete: BigDecimal? = null,
        dailyPrograms: List<DailyProgramInput> = emptyList(),
        waitlistEnabled: Boolean = false,
    ): FeriasDesportivasEdition {
        requireValidDates(startDate, endDate)
        val edition = FeriasDesportivasEdition(
            name = name.trim(),
            type = type,
            startDate = startDate,
            endDate = endDate,
            season = season,
            observations = observations?.trim()?.ifBlank { null },
            maxCapacity = maxCapacity,
            waitlistEnabled = waitlistEnabled,
            isOpen = true,
            pricePerDayAthlete = pricePerDayAthlete,
            pricePerDayNonAthlete = pricePerDayNonAthlete,
            pricePerWeekAthlete = pricePerWeekAthlete,
            pricePerWeekNonAthlete = pricePerWeekNonAthlete,
        )

        tiers.forEach { tier ->
            edition.priceTiers.add(
                FeriasDesportivasPriceTier(
                    edition = edition,
                    label = tier.label.trim(),
                    priceAthlete = tier.priceAthlete,
                    priceNonAthlete = tier.priceNonAthlete,
                    unit = tier.unit,
                ),
            )
        }

        dailyPrograms.forEach { dp ->
            edition.dailyPrograms.add(
                FeriasDesportivasDailyProgram(
                    edition = edition,
                    date = dp.date,
                    programName = dp.programName?.trim()?.ifBlank { null },
                ),
            )
        }

        return editionRepository.save(edition)
    }

    @Transactional
    fun updateEdition(
        editionId: UUID,
        name: String,
        startDate: LocalDate,
        endDate: LocalDate,
        season: String,
        observations: String?,
        maxCapacity: Int?,
        tiers: List<PriceTierInput>,
        pricePerDayAthlete: BigDecimal? = null,
        pricePerDayNonAthlete: BigDecimal? = null,
        pricePerWeekAthlete: BigDecimal? = null,
        pricePerWeekNonAthlete: BigDecimal? = null,
        dailyPrograms: List<DailyProgramInput> = emptyList(),
        waitlistEnabled: Boolean? = null,
    ): FeriasDesportivasEdition {
        requireValidDates(startDate, endDate)
        val edition = findById(editionId)
        val capacityIncreased = isCapacityIncreased(old = edition.maxCapacity, new = maxCapacity)
        edition.name = name.trim()
        edition.startDate = startDate
        edition.endDate = endDate
        edition.season = season
        edition.observations = observations?.trim()?.ifBlank { null }
        edition.maxCapacity = maxCapacity
        // Omitted means "unchanged", not "off".
        edition.waitlistEnabled = waitlistEnabled ?: edition.waitlistEnabled
        edition.pricePerDayAthlete = pricePerDayAthlete
        edition.pricePerDayNonAthlete = pricePerDayNonAthlete
        edition.pricePerWeekAthlete = pricePerWeekAthlete
        edition.pricePerWeekNonAthlete = pricePerWeekNonAthlete

        edition.priceTiers.clear()
        tiers.forEach { tier ->
            edition.priceTiers.add(
                FeriasDesportivasPriceTier(
                    edition = edition,
                    label = tier.label.trim(),
                    priceAthlete = tier.priceAthlete,
                    priceNonAthlete = tier.priceNonAthlete,
                    unit = tier.unit,
                ),
            )
        }

        edition.dailyPrograms.clear()
        dailyPrograms.forEach { dp ->
            edition.dailyPrograms.add(
                FeriasDesportivasDailyProgram(
                    edition = edition,
                    date = dp.date,
                    programName = dp.programName?.trim()?.ifBlank { null },
                ),
            )
        }

        val saved = editionRepository.save(edition)
        if (capacityIncreased) {
            waitlistPromotionService.promoteForFeriasEdition(saved.id!!)
        }
        return saved
    }

    private fun requireValidDates(startDate: LocalDate, endDate: LocalDate) {
        if (endDate.isBefore(startDate)) throw BadRequestException(Messages.EDITION_DATES_INVALID)
    }

    /** More room than before: higher finite cap, or the cap was removed (null = unlimited). */
    private fun isCapacityIncreased(old: Int?, new: Int?): Boolean {
        if (old == null) return false
        if (new == null) return true
        return new > old
    }

    @Transactional(readOnly = true)
    fun findById(editionId: UUID): FeriasDesportivasEdition =
        editionRepository.findById(editionId)
            .orElseThrow { NotFoundException(Messages.FERIAS_EDITION_NOT_FOUND.format(editionId)) }

    @Transactional(readOnly = true)
    fun listAll(): List<FeriasDesportivasEdition> = editionRepository.findAll()

    @Transactional(readOnly = true)
    fun listBySeason(season: String): List<FeriasDesportivasEdition> = editionRepository.findBySeason(season)

    @Transactional(readOnly = true)
    fun listBySeasonAndType(season: String, type: FeriasDesportivasType): List<FeriasDesportivasEdition> =
        editionRepository.findBySeasonAndType(season, type)

    @Transactional(readOnly = true)
    fun listOpen(): List<FeriasDesportivasEdition> = editionRepository.findByIsOpenTrue()

    @Transactional
    fun openEdition(editionId: UUID): FeriasDesportivasEdition {
        val edition = findById(editionId)
        edition.isOpen = true
        return editionRepository.save(edition)
    }

    @Transactional
    fun closeEdition(editionId: UUID): FeriasDesportivasEdition {
        val edition = findById(editionId)
        edition.isOpen = false
        return editionRepository.save(edition)
    }

    @Transactional
    fun deleteEdition(editionId: UUID) {
        if (!editionRepository.existsById(editionId)) {
            throw NotFoundException(Messages.FERIAS_EDITION_NOT_FOUND.format(editionId))
        }
        if (enrollmentRepository.countByEditionId(editionId) > 0) {
            throw ConflictException(Messages.EDITION_HAS_ENROLLMENTS)
        }
        editionRepository.deleteById(editionId)
    }
}

data class PriceTierInput(
    val label: String,
    val priceAthlete: BigDecimal,
    val priceNonAthlete: BigDecimal,
    val unit: PriceTierUnit,
)

data class DailyProgramInput(
    val date: LocalDate,
    val programName: String?,
)
