package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import pt.adcca.error.BadRequestException

class EditionCapacityHelperTest {

    private val helper = EditionCapacityHelper()

    @Test
    fun `validateCapacity throws when edition is closed`() {
        assertThrows(BadRequestException::class.java) {
            helper.validateCapacity(isOpen = false, currentCount = 0, maxCapacity = 10) {}
        }
    }

    @Test
    fun `validateCapacity throws and calls onClose when capacity reached`() {
        var closed = false

        assertThrows(BadRequestException::class.java) {
            helper.validateCapacity(isOpen = true, currentCount = 10, maxCapacity = 10) { closed = true }
        }

        assertTrue(closed)
    }

    @Test
    fun `validateCapacity does nothing when under capacity`() {
        var closed = false

        helper.validateCapacity(isOpen = true, currentCount = 5, maxCapacity = 10) { closed = true }

        assertFalse(closed)
    }

    @Test
    fun `validateCapacity allows unlimited when maxCapacity is null`() {
        var closed = false

        helper.validateCapacity(isOpen = true, currentCount = 9999, maxCapacity = null) { closed = true }

        assertFalse(closed)
    }

    @Test
    fun `autoCloseIfFull calls onClose when count equals maxCapacity`() {
        var closed = false

        helper.autoCloseIfFull(currentCount = 10, maxCapacity = 10) { closed = true }

        assertTrue(closed)
    }

    @Test
    fun `autoCloseIfFull calls onClose when count exceeds maxCapacity`() {
        var closed = false

        helper.autoCloseIfFull(currentCount = 12, maxCapacity = 10) { closed = true }

        assertTrue(closed)
    }

    @Test
    fun `autoCloseIfFull does nothing when under capacity`() {
        var closed = false

        helper.autoCloseIfFull(currentCount = 5, maxCapacity = 10) { closed = true }

        assertFalse(closed)
    }

    @Test
    fun `autoCloseIfFull does nothing when maxCapacity is null`() {
        var closed = false

        helper.autoCloseIfFull(currentCount = 9999, maxCapacity = null) { closed = true }

        assertFalse(closed)
    }
}
