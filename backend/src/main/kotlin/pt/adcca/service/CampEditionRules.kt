package pt.adcca.service

import java.time.LocalDate
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages

/** What the Férias Desportivas and the Colónias editions have in common. */
internal object CampEditionRules {

    fun requireValidDates(startDate: LocalDate, endDate: LocalDate) {
        if (endDate.isBefore(startDate)) throw BadRequestException(Messages.EDITION_DATES_INVALID)
    }

    /** More room than before: higher finite cap, or the cap was removed (null = unlimited). */
    fun isCapacityIncreased(old: Int?, new: Int?): Boolean {
        if (old == null) return false
        if (new == null) return true
        return new > old
    }
}
