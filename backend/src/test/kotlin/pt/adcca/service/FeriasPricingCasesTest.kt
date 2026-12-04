package pt.adcca.service

import com.fasterxml.jackson.databind.JsonNode
import com.fasterxml.jackson.databind.ObjectMapper
import java.math.BigDecimal
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.DynamicTest
import org.junit.jupiter.api.TestFactory

/**
 * The Férias price cases the frontend's feriasPricing.test.ts checks too
 * (fixtures/ferias-pricing-cases.json), so the price the parent sees and the one charged cannot drift.
 */
class FeriasPricingCasesTest {

    @TestFactory
    fun `the backend charges what the shared cases expect`(): List<DynamicTest> {
        val cases = javaClass.getResourceAsStream("/fixtures/ferias-pricing-cases.json")!!
            .use { ObjectMapper().readTree(it) }["cases"]
        return cases.map { case ->
            DynamicTest.dynamicTest(case["name"].asText()) {
                val prices = case["prices"]
                val quote = FeriasPricing.quote(
                    openDays = days(case["openDays"]),
                    selected = days(case["selected"]),
                    prices = FeriasPrices(
                        day = BigDecimal(prices["day"].asText()),
                        week = money(prices["week"]),
                        edition = money(prices["edition"]),
                    ),
                )
                val total = money(case["discountPercent"])?.let { FeriasPricing.lessPercent(quote.total, it) }
                    ?: quote.total
                val expected = case["expected"]
                assertEquals(expected["total"].asText(), total.setScale(2).toPlainString())
                assertEquals(expected["fullWeeks"].asInt(), quote.fullWeeks)
                assertEquals(expected["individualDays"].asInt(), quote.individualDays)
                assertEquals(expected["fullEdition"].asBoolean(), quote.fullEdition)
            }
        }
    }

    private fun days(node: JsonNode) = node.map { LocalDate.parse(it.asText()) }

    private fun money(node: JsonNode?) = node?.takeUnless { it.isNull }?.let { BigDecimal(it.asText()) }
}
