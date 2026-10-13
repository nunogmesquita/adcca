package pt.adcca.service

import org.springframework.stereotype.Component
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages

/**
 * Shared capacity + waiting-list logic for both activity and edition enrollments.
 *
 * The core primitive is [decide], which — given the current confirmed count, an optional
 * maximum and whether a waiting list is enabled — returns whether a new enrollment should be
 * [CapacityDecision.ALLOW]ed, placed on the [CapacityDecision.WAITLIST], or [CapacityDecision.BLOCK]ed.
 *
 * Edition flows also use [validateCapacity] / [autoCloseIfFull] which additionally manage the
 * legacy `isOpen` auto-close behaviour. Auto-close now only applies when the waiting list is
 * disabled, otherwise closing the edition would block the very waitlist enrollments we want to allow.
 */
@Component
class CapacityHelper {

    /**
     * Decides how to treat a new enrollment given current capacity state.
     *
     * @param currentConfirmed number of confirmed (non-waitlisted, non-cancelled) enrollments
     * @param maxCapacity maximum confirmed enrollments allowed (null means unlimited)
     * @param waitlistEnabled whether overflow should go onto a waiting list instead of being blocked
     */
    fun decide(currentConfirmed: Long, maxCapacity: Int?, waitlistEnabled: Boolean): CapacityDecision {
        if (maxCapacity == null || currentConfirmed < maxCapacity) {
            return CapacityDecision.ALLOW
        }
        return if (waitlistEnabled) CapacityDecision.WAITLIST else CapacityDecision.BLOCK
    }

    /**
     * Number of confirmed spots currently free (never negative). Zero when unlimited is not the
     * case and capacity is met or exceeded. Used to decide how many waitlisted enrollments can be
     * promoted after a cancellation or a capacity increase.
     */
    fun freeSpots(currentConfirmed: Long, maxCapacity: Int?): Int {
        if (maxCapacity == null) return Int.MAX_VALUE
        val free = maxCapacity - currentConfirmed
        return if (free < 0) 0 else free.toInt()
    }

    /**
     * Validates that an edition is open and has capacity for a new confirmed enrollment.
     *
     * Returns the [CapacityDecision]:
     * - throws [BadRequestException] when the edition is closed;
     * - returns ALLOW when under capacity;
     * - returns WAITLIST when full and [waitlistEnabled];
     * - throws [BadRequestException] when full and waitlist is disabled.
     *
     * A full edition is not closed here: the throw rolls back the enrollment transaction, so a
     * close written at this point would never persist. Editions close in [autoCloseIfFull] after
     * the enrollment that fills them commits.
     */
    fun validateCapacity(
        isOpen: Boolean,
        currentCount: Long,
        maxCapacity: Int?,
        waitlistEnabled: Boolean = false,
    ): CapacityDecision {
        if (!isOpen) {
            throw BadRequestException(Messages.ENROLLMENTS_CLOSED)
        }
        return when (decide(currentCount, maxCapacity, waitlistEnabled)) {
            CapacityDecision.ALLOW -> CapacityDecision.ALLOW
            CapacityDecision.WAITLIST -> CapacityDecision.WAITLIST
            CapacityDecision.BLOCK -> throw BadRequestException(Messages.FULL_CAPACITY)
        }
    }

    /**
     * Auto-closes the edition once confirmed enrollments reach or exceed max capacity.
     *
     * Only closes when the waiting list is disabled; with a waiting list enabled the edition stays
     * open so parents can keep enrolling onto the list.
     *
     * @param currentCount confirmed enrollment count (after saving the new one)
     * @param maxCapacity maximum allowed confirmed enrollments (null means unlimited)
     * @param onClose callback to persist the edition close
     */
    fun autoCloseIfFull(
        currentCount: Long,
        maxCapacity: Int?,
        waitlistEnabled: Boolean = false,
        onClose: () -> Unit,
    ) {
        if (waitlistEnabled) return
        if (maxCapacity != null && currentCount >= maxCapacity) {
            onClose()
        }
    }
}

enum class CapacityDecision {
    ALLOW, WAITLIST, BLOCK
}
