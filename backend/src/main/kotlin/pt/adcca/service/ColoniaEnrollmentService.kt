package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.ColoniaEnrollment
import pt.adcca.model.ColoniaEnrollmentStatus
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.ColoniaEditionRepository
import pt.adcca.repository.ColoniaEnrollmentRepository
import pt.adcca.repository.ParentRepository
import java.time.LocalDate
import java.util.UUID

@Service
class ColoniaEnrollmentService(
    private val editionService: ColoniaEditionService,
    private val editionRepository: ColoniaEditionRepository,
    private val enrollmentRepository: ColoniaEnrollmentRepository,
    private val parentRepository: ParentRepository,
    private val athleteRepository: AthleteRepository,
    private val emailService: EmailService,
    private val capacityHelper: EditionCapacityHelper,
) {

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
        val edition = editionService.findById(editionId)
        capacityHelper.validateCapacity(
            isOpen = edition.isOpen,
            currentCount = enrollmentRepository.countByEditionId(edition.id!!),
            maxCapacity = edition.maxCapacity,
        ) {
            edition.isOpen = false
            editionRepository.save(edition)
        }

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
            billingMonth = BillingUtils.calculateBillingMonth(edition.startDate),
            status = ColoniaEnrollmentStatus.PENDING,
            observations = observations?.trim()?.ifBlank { null },
        )

        val saved = enrollmentRepository.save(enrollment)
        capacityHelper.autoCloseIfFull(
            currentCount = enrollmentRepository.countByEditionId(edition.id!!),
            maxCapacity = edition.maxCapacity,
        ) {
            edition.isOpen = false
            editionRepository.save(edition)
        }

        // Send confirmation email
        val dates = "${edition.startDate} - ${edition.endDate}"
        emailService.sendColoniaConfirmation(parent.email, parent.name, childName.trim(), edition.name, dates)

        return saved
    }

    @Transactional(readOnly = true)
    fun findById(id: UUID): ColoniaEnrollment =
        enrollmentRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.ENROLLMENT_NOT_FOUND.format(id)) }

    @Transactional
    fun updateEnrollment(
        enrollmentId: UUID,
        childName: String,
        childBirthDate: LocalDate,
        schoolYear: String?,
        observations: String?,
    ): ColoniaEnrollment {
        val enrollment = findById(enrollmentId)
        enrollment.childName = childName.trim()
        enrollment.childBirthDate = childBirthDate
        enrollment.schoolYear = schoolYear?.trim()?.ifBlank { null }
        enrollment.observations = observations?.trim()?.ifBlank { null }
        return enrollmentRepository.save(enrollment)
    }

    @Transactional
    fun cancelEnrollment(id: UUID): ColoniaEnrollment {
        val enrollment = findById(id)
        enrollment.status = ColoniaEnrollmentStatus.CANCELLED
        return enrollmentRepository.save(enrollment)
    }

    @Transactional
    fun deleteEnrollment(id: UUID) {
        val enrollment = findById(id)
        enrollmentRepository.delete(enrollment)
    }

    @Transactional(readOnly = true)
    fun listByEdition(editionId: UUID): List<ColoniaEnrollment> =
        enrollmentRepository.findByEditionId(editionId)

    @Transactional(readOnly = true)
    fun listByParent(parentId: UUID): List<ColoniaEnrollment> =
        enrollmentRepository.findByParentId(parentId)

    @Transactional(readOnly = true)
    fun countByEdition(editionId: UUID): Long = enrollmentRepository.countByEditionId(editionId)
}
