package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import pt.adcca.model.SetScore

class SetResultTest {

    private fun sets(vararg points: Pair<Int, Int>) = points.map { SetScore(it.first, it.second) }

    @Test
    fun `counts the sets each side won`() {
        val result = sets(25 to 20, 18 to 25, 25 to 23, 25 to 10)
        assertEquals(3, SetResult.won(result))
        assertEquals(1, SetResult.lost(result))
    }

    @Test
    fun `accepts any format with a winner`() {
        assertTrue(SetResult.isValid(sets(25 to 20, 25 to 22, 25 to 10)))
        assertTrue(SetResult.isValid(sets(15 to 12, 10 to 15, 15 to 13)))
        assertTrue(SetResult.isValid(sets(21 to 19)))
        assertTrue(SetResult.isValid(sets(20 to 25, 25 to 27, 25 to 21, 25 to 20, 15 to 17)))
    }

    @Test
    fun `refuses a tied set, a drawn match, no sets or too many`() {
        assertFalse(SetResult.isValid(sets(25 to 25, 25 to 20)))
        assertFalse(SetResult.isValid(sets(25 to 20, 20 to 25)))
        assertFalse(SetResult.isValid(emptyList()))
        assertFalse(SetResult.isValid(sets(25 to 1, 25 to 1, 1 to 25, 1 to 25, 15 to 1, 15 to 1)))
    }

    @Test
    fun `refuses negative or absurd points`() {
        assertFalse(SetResult.isValid(sets(-1 to 25)))
        assertFalse(SetResult.isValid(sets(100 to 25)))
    }
}
