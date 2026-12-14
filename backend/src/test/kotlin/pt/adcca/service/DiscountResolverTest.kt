package pt.adcca.service

import java.math.BigDecimal
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import pt.adcca.model.AssociationSettings
import pt.adcca.service.DiscountResolver.BROTHER_DISCOUNT_KEY as SIBLING
import pt.adcca.service.DiscountResolver.COACH_SON_DISCOUNT_KEY as COACH
import pt.adcca.service.DiscountResolver.EDUCATOR_CHILD_DISCOUNT_KEY as EDUCATOR
import pt.adcca.service.DiscountResolver.MULTI_ACTIVITY_DISCOUNT_KEY as MULTI

class DiscountResolverTest {

    private fun settings(sm: Boolean = false, sc: Boolean = false, mc: Boolean = false) = AssociationSettings(
        siblingMultiActivityCumulative = sm,
        siblingCoachChildCumulative = sc,
        multiActivityCoachChildCumulative = mc,
    )

    private fun pct(vararg values: Pair<String, String>) = values.map { it.first to BigDecimal(it.second) }

    private fun keys(result: List<Pair<String, BigDecimal>>) = result.map { it.first }.toSet()

    @Test
    fun `the educator-child discount stacks only with the discounts the admin ticked`() {
        val all = pct(EDUCATOR to "15", SIBLING to "10", MULTI to "5", COACH to "5")
        assertEquals(setOf(EDUCATOR), keys(DiscountResolver.resolve(all, AssociationSettings())))

        val withSibling = AssociationSettings(siblingEducatorChildCumulative = true)
        assertEquals(setOf(EDUCATOR, SIBLING), keys(DiscountResolver.resolve(all, withSibling)))

        val withEveryone = AssociationSettings(
            siblingEducatorChildCumulative = true,
            multiActivityEducatorChildCumulative = true,
            coachChildEducatorChildCumulative = true,
            siblingMultiActivityCumulative = true,
            siblingCoachChildCumulative = true,
            multiActivityCoachChildCumulative = true,
        )
        assertEquals(setOf(EDUCATOR, SIBLING, MULTI, COACH), keys(DiscountResolver.resolve(all, withEveryone)))
    }

    @Test
    fun `a tie between educator-child and sibling keeps educator-child, after coach-child`() {
        assertEquals(
            setOf(EDUCATOR),
            keys(DiscountResolver.resolve(pct(SIBLING to "10", EDUCATOR to "10"), AssociationSettings())),
        )
        assertEquals(
            setOf(COACH),
            keys(DiscountResolver.resolve(pct(EDUCATOR to "10", COACH to "10"), AssociationSettings())),
        )
    }

    @Test
    fun `a single discount is always kept`() {
        assertEquals(setOf(COACH), keys(DiscountResolver.resolve(pct(COACH to "10"), settings())))
    }

    @Test
    fun `cumulative pair keeps both`() {
        val result = DiscountResolver.resolve(pct(SIBLING to "10", MULTI to "5"), settings(sm = true))
        assertEquals(setOf(SIBLING, MULTI), keys(result))
    }

    @Test
    fun `non-cumulative pair keeps the larger discount`() {
        assertEquals(setOf(MULTI), keys(DiscountResolver.resolve(pct(SIBLING to "5", MULTI to "10"), settings())))
        assertEquals(setOf(SIBLING), keys(DiscountResolver.resolve(pct(SIBLING to "15", MULTI to "10"), settings())))
    }

    @Test
    fun `a tie prefers coach-child, then siblings, then multi-activity`() {
        val all = pct(SIBLING to "10", MULTI to "10", COACH to "10")
        assertEquals(setOf(COACH), keys(DiscountResolver.resolve(all, settings())))
        assertEquals(setOf(SIBLING), keys(DiscountResolver.resolve(pct(SIBLING to "10", MULTI to "10"), settings())))
        assertEquals(setOf(COACH), keys(DiscountResolver.resolve(pct(MULTI to "10", COACH to "10"), settings())))
        assertEquals(setOf(COACH), keys(DiscountResolver.resolve(pct(SIBLING to "10", COACH to "10"), settings())))
    }

    @Test
    fun `an excluded discount does not knock out another one`() {
        // coach 20 beats multi 10 (not cumulative); sibling 5 is cumulative with multi only.
        // Pair by pair, sibling would have been dropped by multi even though multi lost.
        val result = DiscountResolver.resolve(
            pct(SIBLING to "5", MULTI to "10", COACH to "20"),
            settings(sm = true, sc = true, mc = false),
        )
        assertEquals(setOf(COACH, SIBLING), keys(result))
    }

    @Test
    fun `every combination of discounts and pair switches keeps a mutually cumulative set of the best discounts`() {
        val names = listOf(SIBLING, MULTI, COACH)
        val amounts = listOf("5", "10")
        for (mask in 1..7) {
            val present = names.filterIndexed { i, _ -> mask and (1 shl i) != 0 }
            for (switches in 0..7) {
                val s = settings(sm = switches and 1 != 0, sc = switches and 2 != 0, mc = switches and 4 != 0)
                for (a in amounts) for (b in amounts) for (c in amounts) {
                    val value = mapOf(SIBLING to a, MULTI to b, COACH to c)
                    val input = present.map { it to BigDecimal(value.getValue(it)) }
                    val kept = DiscountResolver.resolve(input, s).map { it.first }

                    // never drops everything, and every kept pair is allowed together
                    assertEquals(true, kept.isNotEmpty())
                    for (x in kept) for (y in kept) if (x < y) {
                        val allowed = when (setOf(x, y)) {
                            setOf(SIBLING, MULTI) -> s.siblingMultiActivityCumulative
                            setOf(SIBLING, COACH) -> s.siblingCoachChildCumulative
                            else -> s.multiActivityCoachChildCumulative
                        }
                        assertEquals(true, allowed, "mask=$mask switches=$switches $value kept=$kept")
                    }
                    // the largest discount (ties: coach, sibling, multi) is always kept
                    val best = input.sortedWith(
                        compareByDescending<Pair<String, BigDecimal>> { it.second }
                            .thenBy { listOf(COACH, SIBLING, MULTI).indexOf(it.first) },
                    ).first().first
                    assertEquals(true, best in kept, "mask=$mask switches=$switches $value kept=$kept")
                }
            }
        }
    }
}
