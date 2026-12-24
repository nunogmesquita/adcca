package pt.adcca.controller

import java.util.UUID
import org.hamcrest.Matchers.containsString
import org.hamcrest.Matchers.hasItem
import org.hamcrest.Matchers.not
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import pt.adcca.model.EquipmentItem

class ShopControllerIT : ShopTestSupport() {

    private fun place(
        item: EquipmentItem,
        total: String,
        size: String? = null,
        quantity: Int = 1,
        requestId: UUID = UUID.randomUUID(),
        phone: String = "912345678",
        email: String = "ana-${System.nanoTime()}@exemplo.pt",
    ) = mockMvc.post("/api/v1/shop/orders") {
        val sizeJson = size?.let { "\"$it\"" } ?: "null"
        json(
            """{"clientRequestId":"$requestId","name":"Ana Costa","email":"$email","phone":"$phone",
                "lines":[{"itemId":"${item.id}","size":$sizeJson,"quantity":$quantity}],"expectedTotal":$total}""",
        )
    }

    @Test
    fun `the public sees only the articles in the Loja`() {
        val scarf = article(sizes = listOf("S", "M")) { shopSoldOutSizes = listOf("M") }
        val hidden = article("Meias") { inShop = false }
        val removed = article("Gorro") { active = false }

        mockMvc.get("/api/v1/shop/articles").andExpect {
            status { isOk() }
            jsonPath("$[*].id", hasItem(scarf.id.toString()))
            jsonPath("$[*].id", not(hasItem(hidden.id.toString())))
            jsonPath("$[*].id", not(hasItem(removed.id.toString())))
        }
        mockMvc.get("/api/v1/shop/articles/${scarf.id}").andExpect {
            jsonPath("$.sizes[0].soldOut") { value(false) }
            jsonPath("$.sizes[1].soldOut") { value(true) }
            jsonPath("$.soldOut") { value(false) }
        }
        mockMvc.get("/api/v1/shop/articles/${hidden.id}").andExpect { status { isNotFound() } }
    }

    @Test
    fun `placing the same order twice makes one`() {
        val scarf = article()
        val requestId = UUID.randomUUID()
        val tokens = List(2) {
            place(scarf, "10.00", requestId = requestId).andExpect { status { isCreated() } }
                .andReturn().response.contentAsString
        }
        assertEquals(tokens[0], tokens[1])
    }

    @Test
    fun `an order is refused when the price or the articles changed`() {
        val scarf = article(sizes = listOf("S", "M")) { shopSoldOutSizes = listOf("M") }
        place(scarf, "9.00", "S").andExpect {
            status { isConflict() }
            jsonPath("$.code") { value("CART_CHANGED") }
            jsonPath("$.detail", containsString("10,00"))
        }
        place(scarf, "10.00", "M").andExpect { status { isConflict() } }
        place(scarf, "10.00").andExpect { status { isBadRequest() } }
        place(scarf, "110.00", "S", quantity = 11).andExpect { status { isBadRequest() } }
        place(scarf, "10.00", "S", phone = "221234567").andExpect { status { isBadRequest() } }
        place(article("Meias") { inShop = false }, "10.00").andExpect { status { isConflict() } }
    }

    @Test
    fun `one email can only have so many orders waiting for payment`() {
        val scarf = article()
        val email = "muitas-${System.nanoTime()}@exemplo.pt"
        repeat(5) { place(scarf, "10.00", email = email).andExpect { status { isCreated() } } }
        place(scarf, "10.00", email = email.uppercase()).andExpect { status { isTooManyRequests() } }
    }

    @Test
    fun `the order's own page shows its progress and hides the buyer`() {
        val order = paidOrder()
        mockMvc.get("/api/v1/shop/orders/${order.accessToken}").andExpect {
            status { isOk() }
            jsonPath("$.paymentStatus") { value("PAID") }
            jsonPath("$.lines[0].name") { value("Cachecol") }
            jsonPath("$.emailHint") { value("a***@exemplo.pt") }
            content { string(not(containsString("912345678"))) }
            content { string(not(containsString("Ana Costa"))) }
        }
        mockMvc.get("/api/v1/shop/orders/nope").andExpect { status { isNotFound() } }
    }
}
