package pt.adcca.service

import pt.adcca.model.Athlete
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import java.time.LocalDate

/**
 * Shared factory for creating Athlete entities from request DTOs.
 * Eliminates duplication between EnrollmentService and AdminEnrollmentService.
 */
object AthleteFactory {

    @Suppress("LongParameterList")
    fun create(
        name: String,
        birthDate: LocalDate,
        gender: String,
        schoolYear: String?,
        nif: String?,
        cc: String?,
        ccValidity: LocalDate? = null,
        niss: String?,
        healthNumber: String?,
        address: String?,
        zipCode: String?,
        city: String?,
        phone: String?,
        height: Int?,
        weight: Int?,
        isCaldinhasStudent: Boolean,
        parent: Parent,
    ): Athlete {
        return Athlete(
            name = name.trim(),
            birthDate = birthDate,
            gender = Gender.valueOf(gender),
            schoolYear = schoolYear,
            nif = nif?.ifBlank { null },
            cc = cc?.ifBlank { null },
            ccValidity = ccValidity,
            niss = niss?.ifBlank { null },
            healthNumber = healthNumber?.ifBlank { null },
            address = address?.trim()?.ifBlank { null },
            zipCode = zipCode?.trim()?.ifBlank { null },
            city = city?.trim()?.ifBlank { null },
            phone = phone?.ifBlank { null },
            height = height,
            weight = weight,
            isCaldinhasStudent = isCaldinhasStudent,
            parent = parent,
        )
    }
}
