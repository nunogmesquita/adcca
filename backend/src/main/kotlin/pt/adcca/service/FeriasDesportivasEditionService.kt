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
import pt.adcca.model.FeriasDesportivasType
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.FeriasDesportivasEditionRepository
import pt.adcca.repository.FeriasDesportivasEnrollmentRepository

@Service
class FeriasDesportivasEditionService(
    private val enrollmentRepository: FeriasDesportivasEnrollmentRepository,
    private val editionRepository: FeriasDesportivasEditionRepository,
    private val bookingService: FeriasDesportivasEnrollmentService,
    private val documentService: DocumentService,
) {

    @Transactional
    @Suppress("LongParameterList")
    fun createEdition(
        name: String,
        type: FeriasDesportivasType,
        startDate: LocalDate,
        endDate: LocalDate,
        season: String,
        observations: String?,
        maxCapacity: Int?,
        pricePerDayAthlete: BigDecimal? = null,
        pricePerDayNonAthlete: BigDecimal? = null,
        pricePerWeekAthlete: BigDecimal? = null,
        pricePerWeekNonAthlete: BigDecimal? = null,
        pricePerEditionAthlete: BigDecimal? = null,
        pricePerEditionNonAthlete: BigDecimal? = null,
        dailyPrograms: List<DailyProgramInput> = emptyList(),
        waitlistEnabled: Boolean = false,
        siblingDiscountPercent: BigDecimal? = null,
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
            pricePerEditionAthlete = pricePerEditionAthlete,
            pricePerEditionNonAthlete = pricePerEditionNonAthlete,
            siblingDiscountPercent = siblingDiscountPercent,
        )

        dailyPrograms.forEach { dp ->
            edition.dailyPrograms.add(
                FeriasDesportivasDailyProgram(
                    edition = edition,
                    date = dp.date,
                    programName = dp.programName?.trim()?.ifBlank { null },
                    closed = dp.closed,
                ),
            )
        }

        return editionRepository.save(edition)
    }

    @Transactional
    @Suppress("LongParameterList")
    fun updateEdition(
        editionId: UUID,
        name: String,
        startDate: LocalDate,
        endDate: LocalDate,
        season: String,
        observations: String?,
        maxCapacity: Int?,
        pricePerDayAthlete: BigDecimal? = null,
        pricePerDayNonAthlete: BigDecimal? = null,
        pricePerWeekAthlete: BigDecimal? = null,
        pricePerWeekNonAthlete: BigDecimal? = null,
        pricePerEditionAthlete: BigDecimal? = null,
        pricePerEditionNonAthlete: BigDecimal? = null,
        dailyPrograms: List<DailyProgramInput> = emptyList(),
        waitlistEnabled: Boolean? = null,
        siblingDiscountPercent: BigDecimal? = null,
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
        edition.pricePerEditionAthlete = pricePerEditionAthlete
        edition.pricePerEditionNonAthlete = pricePerEditionNonAthlete
        // Bookings keep the percentage they were given; a new one applies to new claims.
        edition.siblingDiscountPercent = siblingDiscountPercent

        edition.dailyPrograms.clear()
        dailyPrograms.forEach { dp ->
            edition.dailyPrograms.add(
                FeriasDesportivasDailyProgram(
                    edition = edition,
                    date = dp.date,
                    programName = dp.programName?.trim()?.ifBlank { null },
                    closed = dp.closed,
                ),
            )
        }

        val saved = editionRepository.save(edition)
        if (capacityIncreased) {
            bookingService.promoteFromWaitlist(saved.id!!)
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
        documentService.deleteAllOf(EntityType.FERIAS_EDITION, editionId)
    }
}

data class DailyProgramInput(
    val date: LocalDate,
    val programName: String?,
    val closed: Boolean = false,
)
