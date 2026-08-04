package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.ColoniaEdition
import pt.adcca.model.ColoniaEnrollment
import pt.adcca.model.ColoniaEnrollmentStatus
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.ColoniaEditionRepository
import pt.adcca.repository.ColoniaEnrollmentRepository
import pt.adcca.repository.ParentRepository
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.UUID

@Service
class ColoniaService(
    private val editionRepository: ColoniaEditionRepository,
    private val enrollmentRepository: ColoniaEnrollmentRepository,
    private val parentRepository: ParentRepository,
    private val athleteRepository: AthleteRepository,
    private val emailService: EmailService,
) {

    // --- Edition CRUD ---

    @Transactional
    fun createEdition(edition: ColoniaEdition): ColoniaEdition = editionRepository.save(edition)

    @Transactional
    fun updateEdition(
        editionId: UUID,
        name: String,
        startDate: LocalDate,
        endDate: LocalDate,
        season: String,
        price: java.math.BigDecimal,
        maxCapacity: Int,
        observations: String?,
    ): ColoniaEdition {
        val edition = findEditionById(editionId)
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
    fun findEditionById(editionId: UUID): ColoniaEdition =
        editionRepository.findById(editionId)
            .orElseThrow { NotFoundException(Messages.COLONIA_EDITION_NOT_FOUND.format(editionId)) }

    @Transactional(readOnly = true)
    fun listAllEditions(): List<ColoniaEdition> = editionRepository.findAll()

    @Transactional(readOnly = true)
    fun listOpenEditions(): List<ColoniaEdition> = editionRepository.findByIsOpenTrue()

    @Transactional(readOnly = true)
    fun listEditionsBySeason(season: String): List<ColoniaEdition> = editionRepository.findBySeason(season)

    @Transactional
    fun openEdition(editionId: UUID): ColoniaEdition {
        val edition = findEditionById(editionId)
        edition.isOpen = true
        return editionRepository.save(edition)
    }

    @Transactional
    fun closeEdition(editionId: UUID): ColoniaEdition {
        val edition = findEditionById(editionId)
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

    // --- Enrollment ---

    @Transactional
    fun enroll(
        editionId: UUID,
        parentId: UUID,
        athleteId: UUID?,
        childName: String,
        childBirthDate: LocalDate,
        schoolYear: String?,
        observations: String?,
    ): ColoniaEnrollment {
        val edition = findEditionById(editionId)
        validateCapacity(edition)

        val parent = parentRepository.findById(parentId)
            .orElseThrow { NotFoundException(Messages.PARENT_NOT_FOUND.format(parentId)) }

        val athlete = athleteId?.let {
            athleteRepository.findById(it).orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(it)) }
        }

        val enrollment = ColoniaEnrollment(
            edition = edition,
            athlete = athlete,
            parent = parent,
            childName = childName.trim(),
            childBirthDate = childBirthDate,
            schoolYear = schoolYear?.trim()?.ifBlank { null },
            amount = edition.price,
            billingMonth = calculateBillingMonth(edition.startDate),
            status = ColoniaEnrollmentStatus.PENDING,
            observations = observations?.trim()?.ifBlank { null },
        )

        val saved = enrollmentRepository.save(enrollment)
        autoCloseIfFull(edition)

        // Send confirmation email (fire-and-forget)
        try {
            val dates = "${edition.startDate} - ${edition.endDate}"
            emailService.sendColoniaConfirmation(parent.email, parent.name, childName.trim(), edition.name, dates)
        } catch (@Suppress("TooGenericExceptionCaught") e: Exception) {
            org.slf4j.LoggerFactory.getLogger(ColoniaService::class.java)
                .error("Failed to send colonia confirmation email to {}", parent.email, e)
        }

        return saved
    }

    @Transactional(readOnly = true)
    fun listEnrollmentsByEdition(editionId: UUID): List<ColoniaEnrollment> =
        enrollmentRepository.findByEditionId(editionId)

    @Transactional(readOnly = true)
    fun listEnrollmentsByParent(parentId: UUID): List<ColoniaEnrollment> =
        enrollmentRepository.findByParentId(parentId)

    @Transactional(readOnly = true)
    fun countEnrollmentsByEdition(editionId: UUID): Long = enrollmentRepository.countByEditionId(editionId)

    // --- Private helpers ---

    private fun validateCapacity(edition: ColoniaEdition) {
        if (!edition.isOpen) {
            throw BadRequestException(Messages.ENROLLMENTS_CLOSED)
        }
        val currentCount = enrollmentRepository.countByEditionId(edition.id!!)
        if (currentCount >= edition.maxCapacity) {
            edition.isOpen = false
            editionRepository.save(edition)
            throw BadRequestException(Messages.FULL_CAPACITY)
        }
    }

    private fun autoCloseIfFull(edition: ColoniaEdition) {
        val count = enrollmentRepository.countByEditionId(edition.id!!)
        if (count >= edition.maxCapacity) {
            edition.isOpen = false
            editionRepository.save(edition)
        }
    }

    private fun calculateBillingMonth(editionStartDate: LocalDate): String =
        editionStartDate.format(DateTimeFormatter.ofPattern("yyyy-MM"))
}
