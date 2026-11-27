package pt.adcca.service

import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Component
import pt.adcca.model.FeriasDesportivasEdition
import pt.adcca.model.FeriasDesportivasEnrollment
import pt.adcca.model.FeriasDesportivasEnrollmentStatus
import pt.adcca.repository.FeriasDesportivasEnrollmentRepository

/**
 * How many children each day of a Férias edition already has. The edition's capacity is per day:
 * a booking takes a place on each of its days, and only confirmed bookings (not waitlisted, not
 * cancelled) take places.
 */
@Component
class FeriasAvailability(
    private val enrollmentRepository: FeriasDesportivasEnrollmentRepository,
) {

    /** Confirmed children per day, leaving out the booking [excluding] (the one being changed). */
    fun takenByDay(editionId: UUID, excluding: UUID? = null): Map<LocalDate, Int> =
        enrollmentRepository.findByEditionId(editionId)
            .filter { it.id != excluding && takesPlaces(it) }
            .flatMap { it.selectedDays }
            .groupingBy { LocalDate.parse(it) }
            .eachCount()

    /** The [days] that have no place left, in date order. */
    fun fullDays(
        edition: FeriasDesportivasEdition,
        days: Collection<LocalDate>,
        excluding: UUID? = null,
    ): List<LocalDate> {
        val max = edition.maxCapacity ?: return emptyList()
        val taken = takenByDay(edition.id!!, excluding)
        return days.filter { (taken[it] ?: 0) >= max }.sorted()
    }

    /** True when every open day of the edition is full. */
    fun everyDayFull(edition: FeriasDesportivasEdition): Boolean {
        val open = FeriasCalendar.openDays(edition)
        return edition.maxCapacity != null && open.isNotEmpty() && fullDays(edition, open).size == open.size
    }

    private fun takesPlaces(booking: FeriasDesportivasEnrollment) =
        !booking.waitlisted && booking.status != FeriasDesportivasEnrollmentStatus.CANCELLED
}
