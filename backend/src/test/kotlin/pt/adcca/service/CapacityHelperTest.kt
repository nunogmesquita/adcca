package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import pt.adcca.error.BadRequestException

class CapacityHelperTest {

    private val helper = CapacityHelper()

    // --- decide ---

    @Test
    fun `decide allows when unlimited`() {
        assertEquals(CapacityDecision.ALLOW, helper.decide(currentConfirmed = 9999, maxCapacity = null, waitlistEnabled = false))
    }

    @Test
    fun `decide allows when under capacity`() {
        assertEquals(CapacityDecision.ALLOW, helper.decide(currentConfirmed = 5, maxCapacity = 10, waitlistEnabled = false))
    }

    @Test
    fun `decide blocks when full and waitlist disabled`() {
        assertEquals(CapacityDecision.BLOCK, helper.decide(currentConfirmed = 10, maxCapacity = 10, waitlistEnabled = false))
    }

    @Test
    fun `decide waitlists when full and waitlist enabled`() {
        assertEquals(CapacityDecision.WAITLIST, helper.decide(currentConfirmed = 10, maxCapacity = 10, waitlistEnabled = true))
    }

    @Test
    fun `decide waitlists when over capacity and waitlist enabled`() {
        assertEquals(CapacityDecision.WAITLIST, helper.decide(currentConfirmed = 12, maxCapacity = 10, waitlistEnabled = true))
    }

    // --- freeSpots ---

    @Test
    fun `freeSpots is unbounded when unlimited`() {
        assertEquals(Int.MAX_VALUE, helper.freeSpots(currentConfirmed = 100, maxCapacity = null))
    }

    @Test
    fun `freeSpots returns remaining spots`() {
        assertEquals(3, helper.freeSpots(currentConfirmed = 7, maxCapacity = 10))
    }

    @Test
    fun `freeSpots is zero when full`() {
        assertEquals(0, helper.freeSpots(currentConfirmed = 10, maxCapacity = 10))
    }

    @Test
    fun `freeSpots is zero (never negative) when over capacity`() {
        assertEquals(0, helper.freeSpots(currentConfirmed = 14, maxCapacity = 10))
    }

    // --- validateCapacity (edition flow) ---

    @Test
    fun `validateCapacity throws when edition is closed`() {
        assertThrows(BadRequestException::class.java) {
            helper.validateCapacity(isOpen = false, currentCount = 0, maxCapacity = 10)
        }
    }

    @Test
    fun `validateCapacity throws and calls onClose when full and waitlist disabled`() {
        var closed = false

        assertThrows(BadRequestException::class.java) {
            helper.validateCapacity(isOpen = true, currentCount = 10, maxCapacity = 10, waitlistEnabled = false) { closed = true }
        }

        assertTrue(closed)
    }

    @Test
    fun `validateCapacity returns WAITLIST when full and waitlist enabled`() {
        var closed = false

        val decision = helper.validateCapacity(
            isOpen = true,
            currentCount = 10,
            maxCapacity = 10,
            waitlistEnabled = true,
        ) { closed = true }

        assertEquals(CapacityDecision.WAITLIST, decision)
        assertFalse(closed)
    }

    @Test
    fun `validateCapacity returns ALLOW when under capacity`() {
        val decision = helper.validateCapacity(isOpen = true, currentCount = 5, maxCapacity = 10)
        assertEquals(CapacityDecision.ALLOW, decision)
    }

    @Test
    fun `validateCapacity allows unlimited when maxCapacity is null`() {
        val decision = helper.validateCapacity(isOpen = true, currentCount = 9999, maxCapacity = null)
        assertEquals(CapacityDecision.ALLOW, decision)
    }

    // --- autoCloseIfFull (edition flow) ---

    @Test
    fun `autoCloseIfFull calls onClose when count equals maxCapacity and waitlist disabled`() {
        var closed = false

        helper.autoCloseIfFull(currentCount = 10, maxCapacity = 10, waitlistEnabled = false) { closed = true }

        assertTrue(closed)
    }

    @Test
    fun `autoCloseIfFull does not close when waitlist enabled`() {
        var closed = false

        helper.autoCloseIfFull(currentCount = 10, maxCapacity = 10, waitlistEnabled = true) { closed = true }

        assertFalse(closed)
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
