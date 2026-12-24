package pt.adcca.controller

import java.math.BigDecimal
import org.hamcrest.Matchers.hasSize
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
import pt.adcca.model.EquipmentItem
import pt.adcca.repository.EquipmentItemRepository

/** Which equipment articles the public Loja sells. */
class ShopArticlesIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var itemRepository: EquipmentItemRepository

    private val created = mutableListOf<EquipmentItem>()

    // The equipment list is seeded and kept between tests, so what a test adds goes.
    @AfterEach
    fun removeArticles() = itemRepository.deleteAllById(created.map { it.id!! })

    private fun article(price: String = "10.00", sizes: List<String>? = null) = itemRepository.save(
        EquipmentItem(name = "Cachecol", category = "Extra", price = BigDecimal(price), availableSizes = sizes),
    ).also(created::add)

    private fun put(url: String, body: String) = mockMvc.put(url) {
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    @Test
    fun `the admin puts an article in the Loja and takes it out`() {
        val item = article(sizes = listOf("S", "M"))

        put("/api/v1/admin/equipment/items/${item.id}/shop", """{"inShop":true,"description":" Quente ","soldOutSizes":["M","XL"]}""").andExpect {
            status { isOk() }
            jsonPath("$.shop.inShop") { value(true) }
            jsonPath("$.shop.description") { value("Quente") }
            jsonPath("$.shop.soldOutSizes", hasSize<Any>(1))
            jsonPath("$.shop.soldOutSizes[0]") { value("M") }
        }
        put("/api/v1/admin/equipment/items/${item.id}/shop", """{"inShop":false}""")
            .andExpect { jsonPath("$.shop.inShop") { value(false) } }
    }

    @Test
    fun `a free article can't be in the Loja, nor become free while it is`() {
        val free = article(price = "0.00")
        put("/api/v1/admin/equipment/items/${free.id}/shop", """{"inShop":true}""")
            .andExpect { status { isBadRequest() } }

        val sold = article()
        put("/api/v1/admin/equipment/items/${sold.id}/shop", """{"inShop":true}""").andExpect { status { isOk() } }
        put("/api/v1/admin/equipment/items/${sold.id}", """{"price":0}""")
            .andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a size the article no longer has stops being sold out`() {
        val item = article(sizes = listOf("S", "M"))
        put("/api/v1/admin/equipment/items/${item.id}/shop", """{"inShop":true,"soldOutSizes":["S","M"]}""")
            .andExpect { jsonPath("$.shop.soldOutSizes", hasSize<Any>(2)) }
        put("/api/v1/admin/equipment/items/${item.id}", """{"availableSizes":["S","L"]}""")
            .andExpect { jsonPath("$.shop.soldOutSizes", hasSize<Any>(1)) }
    }
}
