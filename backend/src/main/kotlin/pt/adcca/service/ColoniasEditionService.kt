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
import pt.adcca.model.ColoniasEdition
import pt.adcca.repository.ColoniasEditionRepository
import pt.adcca.repository.ColoniasEnrollmentRepository

@Service
class ColoniasEditionService(
    private val editionRepository: ColoniasEditionRepository,
    private val enrollmentRepository: ColoniasEnrollmentRepository,
    private val waitlistPromotionService: WaitlistPromotionService,
) {

    @Transactional
    fun createEdition(edition: ColoniasEdition): ColoniasEdition {
        requireValidDates(edition.startDate, edition.endDate)
        return editionRepository.save(edition)
    }

    @Transactional
    fun updateEdition(
        editionId: UUID,
        name: String,
        startDate: LocalDate,
        endDate: LocalDate,
        season: String,
        price: BigDecimal,
        maxCapacity: Int?,
        observations: String?,
        waitlistEnabled: Boolean? = null,
    ): ColoniasEdition {
        requireValidDates(startDate, endDate)
        val edition = findById(editionId)
        refuseBillingMonthChange(edition, startDate)
        val capacityIncreased = isCapacityIncreased(old = edition.maxCapacity, new = maxCapacity)
        edition.name = name.trim()
        edition.startDate = startDate
        edition.endDate = endDate
        edition.season = season
        edition.price = price
        edition.maxCapacity = maxCapacity
        // Omitted means "unchanged", not "off".
        edition.waitlistEnabled = waitlistEnabled ?: edition.waitlistEnabled
        edition.observations = observations?.trim()?.ifBlank { null }
        val saved = editionRepository.save(edition)

        if (capacityIncreased) {
            waitlistPromotionService.promoteForColoniasEdition(saved.id!!)
        }
        return saved
    }

    /**
     * Places are billed in the edition's month, fixed when they are booked: once it has places, the
     * edition can't move to another month (dates within the month can still change).
     */
    private fun refuseBillingMonthChange(edition: ColoniasEdition, startDate: LocalDate) {
        val month = BillingUtils.calculateBillingMonth(startDate)
        if (month == BillingUtils.calculateBillingMonth(edition.startDate)) return
        val hasPlaces = enrollmentRepository.findByEditionId(edition.id!!)
            .any { it.status != pt.adcca.model.ColoniasEnrollmentStatus.CANCELLED }
        if (hasPlaces) throw BadRequestException(Messages.COLONIAS_EDITION_MONTH_LOCKED)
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
    fun findById(editionId: UUID): ColoniasEdition =
        editionRepository.findById(editionId)
            .orElseThrow { NotFoundException(Messages.COLONIAS_EDITION_NOT_FOUND.format(editionId)) }

    @Transactional(readOnly = true)
    fun listAll(): List<ColoniasEdition> = editionRepository.findAll()

    @Transactional(readOnly = true)
    fun listOpen(): List<ColoniasEdition> = editionRepository.findByIsOpenTrue()

    @Transactional(readOnly = true)
    fun listBySeason(season: String): List<ColoniasEdition> = editionRepository.findBySeason(season)

    @Transactional
    fun openEdition(editionId: UUID): ColoniasEdition {
        val edition = findById(editionId)
        edition.isOpen = true
        return editionRepository.save(edition)
    }

    @Transactional
    fun closeEdition(editionId: UUID): ColoniasEdition {
        val edition = findById(editionId)
        edition.isOpen = false
        return editionRepository.save(edition)
    }

    @Transactional
    fun deleteEdition(editionId: UUID) {
        if (!editionRepository.existsById(editionId)) {
            throw NotFoundException(Messages.COLONIAS_EDITION_NOT_FOUND.format(editionId))
        }
        if (enrollmentRepository.countByEditionId(editionId) > 0) {
            throw ConflictException(Messages.EDITION_HAS_ENROLLMENTS)
        }
        editionRepository.deleteById(editionId)
    }
}
