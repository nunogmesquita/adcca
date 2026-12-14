package pt.adcca.service

import java.math.BigDecimal
import pt.adcca.model.AssociationSettings

/**
 * Decides which of an athlete's applicable discounts are charged together.
 *
 * Each pair of discounts is cumulative or not (see [AssociationSettings]). Candidates are taken
 * from the largest discount down, ties broken coach-child, educator-child, sibling, then
 * multi-activity; a candidate is kept only if it is cumulative with every discount already kept. A discount that
 * lost never blocks a later one, so it cannot knock out a third discount by proxy.
 */
object DiscountResolver {

    const val BROTHER_DISCOUNT_KEY = "Desconto Irmão"
    const val MULTI_ACTIVITY_DISCOUNT_KEY = "Desconto Multiatividade"
    const val COACH_SON_DISCOUNT_KEY = "Desconto Filho de Treinador"
    const val EDUCATOR_CHILD_DISCOUNT_KEY = "Desconto Filho de Educador"

    private val TIE_ORDER = listOf(
        COACH_SON_DISCOUNT_KEY,
        EDUCATOR_CHILD_DISCOUNT_KEY,
        BROTHER_DISCOUNT_KEY,
        MULTI_ACTIVITY_DISCOUNT_KEY,
    )

    fun resolve(
        discounts: List<Pair<String, BigDecimal>>,
        settings: AssociationSettings,
    ): List<Pair<String, BigDecimal>> {
        if (discounts.size <= 1) return discounts

        val kept = mutableListOf<Pair<String, BigDecimal>>()
        val byPriority = discounts.sortedWith(
            compareByDescending<Pair<String, BigDecimal>> { it.second }.thenBy { TIE_ORDER.indexOf(it.first) },
        )
        for (candidate in byPriority) {
            if (kept.all { isCumulative(it.first, candidate.first, settings) }) kept.add(candidate)
        }
        return discounts.filter { it in kept }
    }

    private fun isCumulative(a: String, b: String, settings: AssociationSettings): Boolean = when (setOf(a, b)) {
        setOf(BROTHER_DISCOUNT_KEY, MULTI_ACTIVITY_DISCOUNT_KEY) -> settings.siblingMultiActivityCumulative
        setOf(BROTHER_DISCOUNT_KEY, COACH_SON_DISCOUNT_KEY) -> settings.siblingCoachChildCumulative
        setOf(MULTI_ACTIVITY_DISCOUNT_KEY, COACH_SON_DISCOUNT_KEY) -> settings.multiActivityCoachChildCumulative
        setOf(BROTHER_DISCOUNT_KEY, EDUCATOR_CHILD_DISCOUNT_KEY) -> settings.siblingEducatorChildCumulative
        setOf(MULTI_ACTIVITY_DISCOUNT_KEY, EDUCATOR_CHILD_DISCOUNT_KEY) -> settings.multiActivityEducatorChildCumulative
        setOf(COACH_SON_DISCOUNT_KEY, EDUCATOR_CHILD_DISCOUNT_KEY) -> settings.coachChildEducatorChildCumulative
        else -> true
    }
}
