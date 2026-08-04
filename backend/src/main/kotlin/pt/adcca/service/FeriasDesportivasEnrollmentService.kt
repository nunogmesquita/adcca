package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.FeriasDesportivasEdition
import pt.adcca.model.FeriasDesportivasEnrollment
import pt.adcca.model.FeriasDesportivasEnrollmentStatus
import pt.adcca.model.SelectedTier
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.FeriasDesportivasEditionRepository
import pt.adcca.repository.FeriasDesportivasEnrollmentRepository
import pt.adcca.repository.ParentRepository
import java.math.BigDecimal
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.UUID

@Service
class FeriasDesportivasEnrollmentService(
    private val enrollmentRepository: FeriasDesportivasEnrollmentRepository,
    private val editionRepository: FeriasDesportivasEditionRepository,
    private val parentRepository: ParentRepository,
    private val athleteRepository: AthleteRepository,
    private val emailService: EmailService,
) {

    @Transactional
    fun enroll(
        editionId: UUID,
        parentId: UUID,
        athleteId: UUID?,
        childName: String,
        childBirthDate: LocalDate,
        isAdccaAthlete: Boolean,
        selectedTiers: List<TierSelection>,
        observations: String?,
    ): FeriasDesportivasEnrollment {
        val edition = editionRepository.findById(editionId)
            .orElseThrow { NotFoundException(Messages.FERIAS_EDITION_NOT_FOUND.format(editionId)) }

        validateEditionCapacity(edition, editionId)

        val parent = parentRepository.findById(parentId)
            .orElseThrow { NotFoundException(Messages.PARENT_NOT_FOUND.format(parentId)) }

        val athlete = athleteId?.let {
            athleteRepository.findById(it).orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(it)) }
        }

        if (selectedTiers.isEmpty()) {
            throw BadRequestException(Messages.FERIAS_EDITION_TIMEFRAME)
        }

        val resolvedTiers = resolveTiers(edition, selectedTiers, isAdccaAthlete)
        val totalAmount = resolvedTiers.sumOf { it.unitPrice.multiply(BigDecimal(it.quantity)) }

        val enrollment = FeriasDesportivasEnrollment(
            edition = edition,
            athlete = athlete,
            parent = parent,
            childName = childName.trim(),
            childBirthDate = childBirthDate,
            isAdccaAthlete = isAdccaAthlete,
            selectedTiers = resolvedTiers,
            totalAmount = totalAmount,
            billingMonth = calculateBillingMonth(edition.startDate),
            status = FeriasDesportivasEnrollmentStatus.PENDING,
            observations = observations?.trim()?.ifBlank { null },
        )

        val saved = enrollmentRepository.save(enrollment)
        autoCloseIfFull(edition, editionId)

        // Send confirmation email (fire-and-forget)
        try {
            val tierLabels = resolvedTiers.map { "${it.label} x${it.quantity}" }
            emailService.sendFeriasConfirmation(parent.email, parent.name, childName.trim(), edition.name, tierLabels)
        } catch (@Suppress("TooGenericExceptionCaught") e: Exception) {
            org.slf4j.LoggerFactory.getLogger(FeriasDesportivasEnrollmentService::class.java)
                .error("Failed to send ferias confirmation email to {}", parent.email, e)
        }

        return saved
    }

    private fun validateEditionCapacity(edition: FeriasDesportivasEdition, editionId: UUID) {
        if (!edition.isOpen) {
            throw BadRequestException(Messages.ENROLLMENTS_CLOSED)
        }
        if (edition.maxCapacity != null) {
            val currentCount = enrollmentRepository.countByEditionId(editionId)
            if (currentCount >= edition.maxCapacity!!) {
                edition.isOpen = false
                editionRepository.save(edition)
                throw BadRequestException(Messages.FULL_CAPACITY)
            }
        }
    }

    private fun resolveTiers(
        edition: FeriasDesportivasEdition,
        selectedTiers: List<TierSelection>,
        isAdccaAthlete: Boolean,
    ): List<SelectedTier> {
        val tierMap = edition.priceTiers.associateBy { it.id.toString() }
        return selectedTiers.map { sel ->
            val tier = tierMap[sel.tierId]
                ?: throw BadRequestException(Messages.FERIAS_PERIOD_NOT_FOUND.format(sel.tierId))
            val unitPrice = if (isAdccaAthlete) tier.priceAthlete else tier.priceNonAthlete
            SelectedTier(
                tierId = tier.id.toString(),
                label = tier.label,
                quantity = sel.quantity,
                unitPrice = unitPrice,
            )
        }
    }

    private fun autoCloseIfFull(edition: FeriasDesportivasEdition, editionId: UUID) {
        if (edition.maxCapacity != null) {
            val newCount = enrollmentRepository.countByEditionId(editionId)
            if (newCount >= edition.maxCapacity!!) {
                edition.isOpen = false
                editionRepository.save(edition)
            }
        }
    }

    @Transactional(readOnly = true)
    fun listByEdition(editionId: UUID): List<FeriasDesportivasEnrollment> =
        enrollmentRepository.findByEditionId(editionId)

    @Transactional(readOnly = true)
    fun listByParent(parentId: UUID): List<FeriasDesportivasEnrollment> =
        enrollmentRepository.findByParentId(parentId)

    @Transactional(readOnly = true)
    fun listByParentAndMonth(parentId: UUID, billingMonth: String): List<FeriasDesportivasEnrollment> =
        enrollmentRepository.findByParentIdAndBillingMonth(parentId, billingMonth)

    @Transactional(readOnly = true)
    fun countByEdition(editionId: UUID): Long = enrollmentRepository.countByEditionId(editionId)

    private fun calculateBillingMonth(editionStartDate: LocalDate): String {
        return editionStartDate.format(DateTimeFormatter.ofPattern("yyyy-MM"))
    }
}

data class TierSelection(
    val tierId: String,
    val quantity: Int = 1,
)
