package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.ColoniaEdition
import pt.adcca.repository.ColoniaEditionRepository
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID

@Service
class ColoniaEditionService(
    private val editionRepository: ColoniaEditionRepository,
    private val waitlistPromotionService: WaitlistPromotionService,
) {

    @Transactional
    fun createEdition(edition: ColoniaEdition): ColoniaEdition = editionRepository.save(edition)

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
        waitlistEnabled: Boolean = false,
    ): ColoniaEdition {
        val edition = findById(editionId)
        val capacityIncreased = isCapacityIncreased(old = edition.maxCapacity, new = maxCapacity)
        edition.name = name.trim()
        edition.startDate = startDate
        edition.endDate = endDate
        edition.season = season
        edition.price = price
        edition.maxCapacity = maxCapacity
        edition.waitlistEnabled = waitlistEnabled
        edition.observations = observations?.trim()?.ifBlank { null }
        val saved = editionRepository.save(edition)

        if (capacityIncreased) {
            waitlistPromotionService.promoteForColoniaEdition(saved.id!!)
        }
        return saved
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
        editionRepository.deleteById(editionId)
    }
}
