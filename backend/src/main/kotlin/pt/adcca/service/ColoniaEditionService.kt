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
    ): ColoniaEdition {
        val edition = findById(editionId)
        edition.name = name.trim()
        edition.startDate = startDate
        edition.endDate = endDate
        edition.season = season
        edition.price = price
        edition.maxCapacity = maxCapacity
        edition.observations = observations?.trim()?.ifBlank { null }
        return editionRepository.save(edition)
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
