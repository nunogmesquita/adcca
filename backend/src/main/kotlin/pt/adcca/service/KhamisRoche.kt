package pt.adcca.service

import kotlin.math.roundToInt
import pt.adcca.model.enums.Gender

/**
 * Predicted adult height by the Khamis-Roche method (Pediatrics 1994;94:504-507), with the corrected
 * coefficients of the erratum (Pediatrics 1995;95:457). The original print has the weight column a
 * decimal place out, and copies of it still circulate: these values predict the same adult height for
 * a median child at every age, which is how they were told apart. The method works in inches and pounds.
 */
@Suppress("MagicNumber")
object KhamisRoche {
    const val MIN_AGE = 4.0
    const val MAX_AGE = 17.5

    private const val CM_PER_INCH = 2.54
    private const val POUNDS_PER_KG = 2.20462
    private const val BANDS_PER_YEAR = 2.0

    private class Coefficients(val intercept: Double, val height: Double, val weight: Double, val midParent: Double)

    private fun c(intercept: Double, height: Double, weight: Double, midParent: Double) =
        Coefficients(intercept, height, weight, midParent)

    /** From age 4.0 to 17.5, one row per half year. */
    private val BOYS = listOf(
        c(-10.2567, 1.23812, -0.087235, 0.50286),
        c(-10.719, 1.15964, -0.074454, 0.52887),
        c(-11.0213, 1.10674, -0.064778, 0.53919),
        c(-11.1556, 1.0748, -0.05776, 0.53691),
        c(-11.1138, 1.05923, -0.052947, 0.52513),
        c(-11.0221, 1.05542, -0.049892, 0.50692),
        c(-10.9984, 1.05877, -0.048144, 0.48538),
        c(-11.0214, 1.06467, -0.047256, 0.46361),
        c(-11.0696, 1.06853, -0.046778, 0.44469),
        c(-11.122, 1.06572, -0.046261, 0.43171),
        c(-11.1571, 1.05166, -0.045254, 0.42776),
        c(-11.1405, 1.02174, -0.043311, 0.43593),
        c(-11.038, 0.97135, -0.039981, 0.45932),
        c(-10.8286, 0.89589, -0.034814, 0.50101),
        c(-10.4917, 0.81239, -0.02905, 0.54781),
        c(-10.0065, 0.74134, -0.024167, 0.58409),
        c(-9.3522, 0.68325, -0.020076, 0.60927),
        c(-8.6055, 0.63869, -0.016681, 0.62279),
        c(-7.8632, 0.60818, -0.013895, 0.62407),
        c(-7.1348, 0.59228, -0.011624, 0.61253),
        c(-6.4299, 0.59151, -0.009776, 0.58762),
        c(-5.7578, 0.60643, -0.008261, 0.54875),
        c(-5.1282, 0.63757, -0.006988, 0.49536),
        c(-4.5092, 0.68548, -0.005863, 0.42687),
        c(-3.9292, 0.75069, -0.004795, 0.34271),
        c(-3.4873, 0.83375, -0.003695, 0.24231),
        c(-3.283, 0.9352, -0.00247, 0.1251),
        c(-3.4156, 1.05558, -0.001027, -0.0095),
    )

    private val GIRLS = listOf(
        c(-8.1325, 1.24768, -0.19435, 0.44774),
        c(-6.47656, 1.22177, -0.18519, 0.41381),
        c(-5.13582, 1.19932, -0.1753, 0.38467),
        c(-4.13791, 1.1788, -0.16484, 0.36039),
        c(-3.51039, 1.15866, -0.154, 0.34105),
        c(-3.14322, 1.13737, -0.14294, 0.32672),
        c(-2.87645, 1.11342, -0.13184, 0.31748),
        c(-2.66291, 1.08525, -0.12086, 0.3134),
        c(-2.45559, 1.05135, -0.11019, 0.31457),
        c(-2.20728, 1.01018, -0.09999, 0.32105),
        c(-1.87098, 0.9602, -0.09044, 0.33291),
        c(-1.0633, 0.89989, -0.08171, 0.35025),
        c(0.33468, 0.82771, -0.07397, 0.37312),
        c(1.97366, 0.74213, -0.06739, 0.40161),
        c(3.50436, 0.67173, -0.06136, 0.42042),
        c(4.57747, 0.6415, -0.05518, 0.41686),
        c(4.84365, 0.64452, -0.04894, 0.3949),
        c(4.27869, 0.67386, -0.04272, 0.3585),
        c(3.21417, 0.7226, -0.03661, 0.31163),
        c(1.83456, 0.78383, -0.03067, 0.25826),
        c(0.32425, 0.85062, -0.025, 0.20235),
        c(-1.13224, 0.91605, -0.01967, 0.14787),
        c(-2.35055, 0.97319, -0.01477, 0.0988),
        c(-3.10326, 1.01514, -0.01037, 0.05909),
        c(-3.17885, 1.03496, -0.00655, 0.03272),
        c(-2.41657, 1.02573, -0.0034, 0.02364),
        c(-0.65579, 0.98054, -0.001, 0.03584),
        c(2.26429, 0.89246, 0.00057, 0.07327),
    )

    /** The child's adult height in cm, or null outside the ages the method covers. */
    fun predictAdultHeight(
        gender: Gender,
        ageYears: Double,
        heightCm: Double,
        weightKg: Double,
        fatherCm: Double,
        motherCm: Double,
    ): Double? {
        val band = (ageYears * BANDS_PER_YEAR).roundToInt() / BANDS_PER_YEAR
        if (band < MIN_AGE || band > MAX_AGE) return null
        val table = if (gender == Gender.M) BOYS else GIRLS
        val row = table[((band - MIN_AGE) * BANDS_PER_YEAR).toInt()]
        val midParent = (fatherCm + motherCm) / 2 / CM_PER_INCH
        val inches = row.intercept + row.height * heightCm / CM_PER_INCH +
            row.weight * weightKg * POUNDS_PER_KG + row.midParent * midParent
        return inches * CM_PER_INCH
    }
}
