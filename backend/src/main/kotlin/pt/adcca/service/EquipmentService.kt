package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.NotFoundException
import pt.adcca.model.EquipmentItem
import pt.adcca.repository.EquipmentItemRepository
import java.math.BigDecimal
import java.util.UUID

@Service
class EquipmentService(
    private val equipmentItemRepository: EquipmentItemRepository,
) {

    @Transactional(readOnly = true)
    fun listAll(): List<EquipmentItem> = equipmentItemRepository.findAllByOrderBySortOrderAsc()

    @Transactional(readOnly = true)
    fun findBySportAndLevel(sport: String, level: String): List<EquipmentItem> =
        equipmentItemRepository.findBySportAndLevel(sport, level)

    @Transactional(readOnly = true)
    fun findByKitGroup(kitGroup: String): List<EquipmentItem> =
        equipmentItemRepository.findByKitGroup(kitGroup)

    @Transactional
    fun updatePrice(itemId: UUID, price: BigDecimal): EquipmentItem {
        val item = equipmentItemRepository.findById(itemId)
            .orElseThrow { NotFoundException("Artigo não encontrado: $itemId") }
        item.price = price
        return equipmentItemRepository.save(item)
    }
}
