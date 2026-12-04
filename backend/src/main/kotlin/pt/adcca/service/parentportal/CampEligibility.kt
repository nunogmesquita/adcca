package pt.adcca.service.parentportal

import java.time.LocalDate
import pt.adcca.model.Athlete

/**
 * Who a holiday camp is for, as the club advertises it: the Férias Desportivas take children from 6
 * to 13 years old, the Colónias are for the 3.º and 4.º ano.
 */
object CampEligibility {

    const val FERIAS_MIN_AGE = 6
    const val FERIAS_MAX_AGE = 13

    private val COLONIAS_SCHOOL_YEARS = setOf("ANO_3", "ANO_4")

    /**
     * Whether the child is of age for a Férias Desportivas edition starting on [editionStart]: the
     * age they turn in the edition's year, as the sign-up counts it.
     */
    fun feriasAge(child: Athlete, editionStart: LocalDate): Boolean = feriasAge(child.birthDate, editionStart)

    /** As above, for a child known only by [birthDate]: one turning 6 on 31 December may already come. */
    fun feriasAge(birthDate: LocalDate, editionStart: LocalDate): Boolean =
        editionStart.year - birthDate.year in FERIAS_MIN_AGE..FERIAS_MAX_AGE

    /** Whether the child is in a school year the Colónias take; a child with no year on record is not. */
    fun coloniasYear(child: Athlete): Boolean = coloniasYear(child.schoolYear)

    /** Whether [schoolYear] (ANO_3...) is one the Colónias take. */
    fun coloniasYear(schoolYear: String?): Boolean = schoolYear in COLONIAS_SCHOOL_YEARS
}
