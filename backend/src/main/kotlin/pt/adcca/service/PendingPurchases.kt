package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import pt.adcca.model.ColoniasEnrollment
import pt.adcca.model.ColoniasEnrollmentStatus
import pt.adcca.model.EquipmentOrder
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.FeriasDesportivasEnrollment
import pt.adcca.model.FeriasDesportivasEnrollmentStatus
import pt.adcca.repository.ColoniasEnrollmentRepository
import pt.adcca.repository.EquipmentOrderRepository
import pt.adcca.repository.FeriasDesportivasEnrollmentRepository

/**
 * Camp enrollments and equipment orders still in progress (not yet invoiced / delivered). They are
 * separate purchases: archiving an athlete only warns about them, while a parent can't be archived or
 * erased until they are done.
 */
@Component
class PendingPurchases(
    private val feriasRepository: FeriasDesportivasEnrollmentRepository,
    private val coloniasRepository: ColoniasEnrollmentRepository,
    private val equipmentOrderRepository: EquipmentOrderRepository,
) {

    @Transactional(readOnly = true)
    fun ofAthlete(athleteId: UUID): List<String> = labels(
        feriasRepository.findByAthleteId(athleteId),
        coloniasRepository.findByAthleteId(athleteId),
        equipmentOrderRepository.findByAthleteId(athleteId),
    )

    @Transactional(readOnly = true)
    fun ofParent(parentId: UUID): List<String> = labels(
        feriasRepository.findByParentId(parentId),
        coloniasRepository.findByParentId(parentId),
        equipmentOrderRepository.findByParentId(parentId),
    )

    private fun labels(
        ferias: List<FeriasDesportivasEnrollment>,
        colonias: List<ColoniasEnrollment>,
        orders: List<EquipmentOrder>,
    ): List<String> =
        ferias.filter { it.status == FeriasDesportivasEnrollmentStatus.PENDING }
            .map { "Férias Desportivas - ${it.edition.name} (${it.childName})" } +
            colonias.filter { it.status == ColoniasEnrollmentStatus.PENDING }
                .map { "Colónias - ${it.edition.name} (${it.childName})" } +
            orders.filter { it.status in OPEN_ORDER }
                .map { order -> "Encomenda de equipamento" + (order.recipientName?.let { " ($it)" } ?: "") }
}

/** Orders the family is still waiting on, wholly or in part. */
private val OPEN_ORDER = setOf(
    EquipmentOrderStatus.PENDING,
    EquipmentOrderStatus.AWAITING,
    EquipmentOrderStatus.PARTIALLY_DELIVERED,
)
