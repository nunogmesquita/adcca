package pt.adcca.controller

import java.util.UUID
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.EquipmentItemResponse
import pt.adcca.controller.dto.EquipmentItemsBySportResponse
import pt.adcca.model.EquipmentItem
import pt.adcca.service.EquipmentService

@RestController
@RequestMapping("/api/v1/equipment")
class PublicEquipmentController(
    private val equipmentService: EquipmentService,
) {

    @GetMapping("/items")
    fun getItemsForAthlete(@RequestParam athleteId: UUID): EquipmentItemsBySportResponse {
        val result = equipmentService.findItemsForAthlete(athleteId)
        val kitPrices = equipmentService.getKitGroupPrices()
        return EquipmentItemsBySportResponse(
            kits = result.kits.mapValues { (_, items) -> items.map { it.toResponse() } },
            kitPrices = kitPrices,
            extras = result.extras.map { it.toResponse() },
        )
    }
}

private fun EquipmentItem.toResponse() = EquipmentItemResponse(
    id = id.toString(),
    name = name,
    category = category,
    sport = sport,
    level = level,
    price = price,
    isKitItem = isKitItem,
    kitGroup = kitGroup,
    sortOrder = sortOrder,
    imageUrl = imageUrl,
    availableSizes = availableSizes,
    active = active,
)
