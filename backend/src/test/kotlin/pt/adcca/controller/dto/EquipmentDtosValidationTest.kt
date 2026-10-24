package pt.adcca.controller.dto

import jakarta.validation.Validation
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class EquipmentDtosValidationTest {

    private val validator = Validation.buildDefaultValidatorFactory().validator

    private fun invalidFields(request: Any) = validator.validate(request).map { it.propertyPath.toString() }.toSet()

    @Test
    fun `an order with valid kits and items is valid`() {
        val request = CreateEquipmentOrderRequest(
            kits = listOf(OrderKitDto(kitName = "Kit Futsal", quantity = 2)),
            items = listOf(OrderItemDto(itemId = "item-1", quantity = 3)),
        )

        assertTrue(validator.validate(request).isEmpty())
    }

    // @Valid sits on the list's type argument, so this also checks that Kotlin emits it to bytecode.
    @Test
    fun `each kit and item in the lists is validated`() {
        val request = CreateEquipmentOrderRequest(
            kits = listOf(OrderKitDto(kitName = " ", quantity = 0)),
            items = listOf(OrderItemDto(itemId = "item-1"), OrderItemDto(itemId = "", quantity = 51)),
        )

        assertEquals(
            setOf("kits[0].kitName", "kits[0].quantity", "items[1].itemId", "items[1].quantity"),
            invalidFields(request),
        )
    }
}
