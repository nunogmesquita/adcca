package pt.adcca.service

import org.springframework.stereotype.Component
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages

/**
 * Shared capacity validation and auto-close logic for edition-based enrollments.
 * Used by both Colónia and Férias Desportivas enrollment services.
 */
@Component
class EditionCapacityHelper {

    /**
     * Validates that the edition is open and has available capacity.
     * If capacity is reached, calls [onClose] to persist the closed state and throws.
     *
     * @param isOpen whether the edition currently accepts enrollments
     * @param currentCount current number of enrollments
     * @param maxCapacity maximum allowed enrollments (null means unlimited)
     * @param onClose callback to persist the edition close (e.g., save to DB)
     */
    fun validateCapacity(
        isOpen: Boolean,
        currentCount: Long,
        maxCapacity: Int?,
        onClose: () -> Unit,
    ) {
        if (!isOpen) {
            throw BadRequestException(Messages.ENROLLMENTS_CLOSED)
        }
        if (maxCapacity != null && currentCount >= maxCapacity) {
            onClose()
            throw BadRequestException(Messages.FULL_CAPACITY)
        }
    }

    /**
     * Auto-closes the edition if the current enrollment count has reached or exceeded max capacity.
     *
     * @param currentCount current number of enrollments (after saving the new one)
     * @param maxCapacity maximum allowed enrollments (null means unlimited)
     * @param onClose callback to persist the edition close
     */
    fun autoCloseIfFull(
        currentCount: Long,
        maxCapacity: Int?,
        onClose: () -> Unit,
    ) {
        if (maxCapacity != null && currentCount >= maxCapacity) {
            onClose()
        }
    }
}
