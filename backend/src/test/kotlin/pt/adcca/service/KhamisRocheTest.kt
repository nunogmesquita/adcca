package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import pt.adcca.model.enums.Gender

class KhamisRocheTest {

    private val father = 176.5
    private val mother = 163.0

    private fun predict(gender: Gender, age: Double, height: Double, weight: Double) =
        KhamisRoche.predictAdultHeight(gender, age, height, weight, father, mother)

    @Test
    fun `a boy's prediction follows the formula in inches and pounds`() {
        // Age 13.5: -7.1348 + 0.59228 H - 0.011624 W + 0.61253 M, worked by hand from the corrected table.
        val inches = -7.1348 + 0.59228 * 63.0 - 0.011624 * (50.0 * 2.20462) + 0.61253 * (170.0 / 2.54)
        val cm = KhamisRoche.predictAdultHeight(Gender.M, 13.5, 63.0 * 2.54, 50.0, 170.0, 170.0)
        assertEquals(inches * 2.54, cm!!, 1e-9)
    }

    @Test
    fun `the age band is the nearest half year`() {
        assertEquals(predict(Gender.M, 13.5, 160.0, 50.0), predict(Gender.M, 13.3, 160.0, 50.0))
        assertEquals(predict(Gender.M, 13.0, 160.0, 50.0), predict(Gender.M, 13.2, 160.0, 50.0))
    }

    /**
     * Guards the erratum: with the original print's weight column these drift by up to 15 cm with age.
     * A median child of average parents should land near the adult median at every age.
     */
    @Test
    fun `a median boy is predicted the same adult height at every age`() {
        val medians = mapOf(
            4.0 to (102.5 to 16.5),
            8.0 to (128.0 to 25.5),
            12.0 to (149.5 to 41.0),
            14.0 to (164.0 to 52.0),
            16.0 to (173.5 to 61.5),
        )
        medians.forEach { (age, child) ->
            assertEquals(177.5, predict(Gender.M, age, child.first, child.second)!!, 1.5, "age $age")
        }
    }

    @Test
    fun `a median girl is predicted the same adult height at every age`() {
        val medians = mapOf(
            4.0 to (101.0 to 16.0),
            8.0 to (127.5 to 25.5),
            12.0 to (151.5 to 42.0),
            14.0 to (160.0 to 50.0),
            16.0 to (162.5 to 54.0),
        )
        medians.forEach { (age, child) ->
            assertEquals(164.5, predict(Gender.F, age, child.first, child.second)!!, 1.5, "age $age")
        }
    }

    @Test
    fun `both ends of the tables are reachable and nothing past them`() {
        assertNotNull(predict(Gender.M, 4.0, 102.0, 16.0))
        assertNotNull(predict(Gender.F, 17.5, 163.0, 55.0))
        assertNull(predict(Gender.M, 3.5, 95.0, 14.0))
        assertNull(predict(Gender.M, 18.0, 176.0, 70.0))
    }
}
