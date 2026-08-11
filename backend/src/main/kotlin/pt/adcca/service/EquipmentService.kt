package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EquipmentItem
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EquipmentItemRepository
import java.math.BigDecimal
import java.util.UUID

@Service
class EquipmentService(
    private val equipmentItemRepository: EquipmentItemRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val athleteRepository: AthleteRepository,
    private val kitGroupRepository: pt.adcca.repository.EquipmentKitGroupRepository,
) {

    @Transactional(readOnly = true)
    fun listAll(): List<EquipmentItem> = equipmentItemRepository.findAllByOrderBySortOrderAsc()

    @Transactional(readOnly = true)
    fun findBySportAndLevel(sport: String, level: String): List<EquipmentItem> =
        equipmentItemRepository.findBySportAndLevel(sport, level)

    @Transactional(readOnly = true)
    fun findByKitGroup(kitGroup: String): List<EquipmentItem> =
        equipmentItemRepository.findByKitGroup(kitGroup)

    /**
     * Returns kit items grouped by sport (only sports the athlete is enrolled in)
     * plus all extra (non-kit) items. Only active items are returned.
     */
    @Transactional(readOnly = true)
    fun findItemsForAthlete(athleteId: UUID): ItemsForAthlete {
        athleteRepository.findById(athleteId)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }

        val activeEnrollments = enrollmentRepository.findByAthleteId(athleteId)
            .filter { it.status == EnrollmentStatus.ACTIVE }
        if (activeEnrollments.isEmpty()) {
            throw BadRequestException(Messages.ACTIVE_ENROLLMENTS_NOT_FOUND)
        }

        val sports = activeEnrollments.map { it.activity.sport }.distinct()
        val kitItems = equipmentItemRepository.findByActiveTrueAndSportInAndIsKitItemTrueOrderBySortOrderAsc(sports)
        val extras = equipmentItemRepository.findByActiveTrueAndIsKitItemFalseOrderBySortOrderAsc()

        return ItemsForAthlete(
            kits = kitItems.groupBy { it.sport ?: "Outro" },
            extras = extras,
        )
    }

    @Transactional
    fun updatePrice(itemId: UUID, price: BigDecimal): EquipmentItem {
        val item = equipmentItemRepository.findById(itemId)
            .orElseThrow { NotFoundException(Messages.EQUIPMENT_ITEM_NOT_FOUND.format(itemId)) }
        item.price = price
        return equipmentItemRepository.save(item)
    }

    @Transactional(readOnly = true)
    fun listKitGroups(): List<pt.adcca.model.EquipmentKitGroup> = kitGroupRepository.findAll()

    @Transactional
    fun updateKitGroupPrice(name: String, price: BigDecimal): pt.adcca.model.EquipmentKitGroup {
        val group = kitGroupRepository.findById(name)
            .orElseThrow { NotFoundException(Messages.EQUIPMENT_KIT_NOT_FOUND.format(name)) }
        group.price = price
        return kitGroupRepository.save(group)
    }

    @Transactional(readOnly = true)
    fun getKitGroupPrices(): Map<String, BigDecimal> {
        return kitGroupRepository.findAll().associate { it.name to it.price }
    }
}

data class ItemsForAthlete(
    val kits: Map<String, List<EquipmentItem>>,
    val extras: List<EquipmentItem>,
)
