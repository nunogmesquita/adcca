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
import pt.adcca.model.ColoniaEdition
import pt.adcca.repository.ColoniaEditionRepository
import pt.adcca.repository.ColoniaEnrollmentRepository

@Service
class ColoniaEditionService(
    private val editionRepository: ColoniaEditionRepository,
    private val enrollmentRepository: ColoniaEnrollmentRepository,
    private val waitlistPromotionService: WaitlistPromotionService,
) {

    @Transactional
    fun createEdition(edition: ColoniaEdition): ColoniaEdition {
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
    ): ColoniaEdition {
        requireValidDates(startDate, endDate)
        val edition = findById(editionId)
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
            waitlistPromotionService.promoteForColoniaEdition(saved.id!!)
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
    fun findById(editionId: UUID): ColoniaEdition =
        editionRepository.findById(editionId)
            .orElseThrow { NotFoundException(Messages.COLONIA_EDITION_NOT_FOUND.format(editionId)) }

    @Transactional(readOnly = true)
    fun listAll(): List<ColoniaEdition> = editionRepository.findAll()

    @Transactional(readOnly = true)
    fun listOpen(): List<ColoniaEdition> = editionRepository.findByIsOpenTrue()

    @Transactional(readOnly = true)
    fun listBySeason(season: String): List<ColoniaEdition> = editionRepository.findBySeason(season)

    @Transactional
    fun openEdition(editionId: UUID): ColoniaEdition {
        val edition = findById(editionId)
        edition.isOpen = true
        return editionRepository.save(edition)
    }

    @Transactional
    fun closeEdition(editionId: UUID): ColoniaEdition {
        val edition = findById(editionId)
        edition.isOpen = false
        return editionRepository.save(edition)
    }

    @Transactional
    fun deleteEdition(editionId: UUID) {
        if (!editionRepository.existsById(editionId)) {
            throw NotFoundException(Messages.COLONIA_EDITION_NOT_FOUND.format(editionId))
        }
        if (enrollmentRepository.countByEditionId(editionId) > 0) {
            throw ConflictException(Messages.EDITION_HAS_ENROLLMENTS)
        }
        editionRepository.deleteById(editionId)
    }
}
