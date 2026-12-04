package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.FeriasDesportivasDailyProgram
import pt.adcca.model.FeriasDesportivasEdition
import pt.adcca.model.FeriasDesportivasEnrollmentStatus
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
        educatorDiscountPercent: BigDecimal? = null,
    ): FeriasDesportivasEdition {
        requireValidDates(startDate, endDate)
        if (editionRepository.findBySeasonAndType(season, type).isNotEmpty()) {
            throw ConflictException(Messages.FERIAS_EDITION_EXISTS)
        }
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
            educatorDiscountPercent = educatorDiscountPercent,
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

    /**
     * The edition's days as sent: a day already there is updated in place, so saving an edition
     * unchanged doesn't insert a second row for a date before the old one is deleted (one per date).
     */
    private fun replaceDailyPrograms(edition: FeriasDesportivasEdition, dailyPrograms: List<DailyProgramInput>) {
        val byDate = dailyPrograms.associateBy { it.date }
        edition.dailyPrograms.removeIf { it.date !in byDate }
        val existing = edition.dailyPrograms.associateBy { it.date }
        byDate.values.forEach { dp ->
            val name = dp.programName?.trim()?.ifBlank { null }
            val day = existing[dp.date]
            if (day != null) {
                day.programName = name
                day.closed = dp.closed
            } else {
                edition.dailyPrograms.add(
                    FeriasDesportivasDailyProgram(
                        edition = edition,
                        date = dp.date,
                        programName = name,
                        closed = dp.closed,
                    ),
                )
            }
        }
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
        educatorDiscountPercent: BigDecimal? = null,
    ): FeriasDesportivasEdition {
        requireValidDates(startDate, endDate)
        val edition = findById(editionId)
        if (editionRepository.findBySeasonAndType(season, edition.type).any { it.id != editionId }) {
            throw ConflictException(Messages.FERIAS_EDITION_EXISTS)
        }
        refuseShuttingBookedDays(editionId, startDate, endDate, dailyPrograms)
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
        edition.educatorDiscountPercent = educatorDiscountPercent

        replaceDailyPrograms(edition, dailyPrograms)

        val saved = editionRepository.save(edition)
        if (capacityIncreased) {
            bookingService.promoteFromWaitlist(saved.id!!)
        }
        return saved
    }

    /**
     * New dates or closed days may not leave a booking with a day the edition no longer runs: the
     * admin removes those days from the bookings first, where the payment difference shows.
     */
    private fun refuseShuttingBookedDays(
        editionId: UUID,
        startDate: LocalDate,
        endDate: LocalDate,
        dailyPrograms: List<DailyProgramInput>,
    ) {
        val closed = dailyPrograms.filter { it.closed }.map { it.date }.toSet()
        val shut = enrollmentRepository.findByEditionId(editionId)
            .filter { it.status != FeriasDesportivasEnrollmentStatus.CANCELLED }
            .flatMap { it.days() }
            .filter { it.isBefore(startDate) || it.isAfter(endDate) || it in closed }
            .distinct()
            .sorted()
        if (shut.isNotEmpty()) {
            val days = shut.joinToString(", ") { it.format(DateTimeFormatter.ofPattern("dd/MM/yyyy")) }
            throw ConflictException(Messages.FERIAS_BOOKED_DAYS_SHUT.format(days))
        }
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
        edition.closedWhenFull = false
        return editionRepository.save(edition)
    }

    @Transactional
    fun closeEdition(editionId: UUID): FeriasDesportivasEdition {
        val edition = findById(editionId)
        edition.isOpen = false
        edition.closedWhenFull = false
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
