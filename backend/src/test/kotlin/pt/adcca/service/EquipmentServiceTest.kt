package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.whenever
import pt.adcca.error.NotFoundException
import pt.adcca.model.EquipmentItem
import pt.adcca.repository.EquipmentItemRepository
import java.math.BigDecimal
import java.util.Optional
import java.util.UUID

@ExtendWith(MockitoExtension::class)
class EquipmentServiceTest {

    @InjectMocks
    private lateinit var service: EquipmentService

    @Mock
    private lateinit var equipmentItemRepository: EquipmentItemRepository

    private fun createItem(name: String, price: BigDecimal): EquipmentItem {
        val item = EquipmentItem(
            name = name,
            category = "Kit",
            sport = "Futsal",
            price = price,
            isKitItem = true,
            kitGroup = "Futsal",
            sortOrder = 1,
        )
        item.id = UUID.randomUUID()
        return item
    }

    @Test
    fun `listAll returns items ordered`() {
        val items = listOf(createItem("Camisola", BigDecimal("25.00")))
        whenever(equipmentItemRepository.findAllByOrderBySortOrderAsc()).thenReturn(items)

        val result = service.listAll()

        assertEquals(1, result.size)
        assertEquals("Camisola", result[0].name)
    }

    @Test
    fun `findBySportAndLevel delegates to repository`() {
        val items = listOf(createItem("Camisola", BigDecimal("25.00")))
        whenever(equipmentItemRepository.findBySportAndLevel("Futsal", "PETIZES")).thenReturn(items)

        val result = service.findBySportAndLevel("Futsal", "PETIZES")

        assertEquals(1, result.size)
    }

    @Test
    fun `updatePrice updates and saves`() {
        val item = createItem("Camisola", BigDecimal("25.00"))
        whenever(equipmentItemRepository.findById(item.id!!)).thenReturn(Optional.of(item))
        whenever(equipmentItemRepository.save(any<EquipmentItem>())).thenAnswer { it.arguments[0] }

        val result = service.updatePrice(item.id!!, BigDecimal("30.00"))

        assertEquals(BigDecimal("30.00"), result.price)
    }

    @Test
    fun `updatePrice throws when not found`() {
        val id = UUID.randomUUID()
        whenever(equipmentItemRepository.findById(id)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.updatePrice(id, BigDecimal("10.00"))
        }
    }
}
