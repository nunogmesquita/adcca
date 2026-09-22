package pt.adcca.service

import pt.adcca.controller.dto.AthleteFieldsRequest
import pt.adcca.model.Athlete
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import java.time.LocalDate

/**
 * Shared factory for creating Athlete entities from request DTOs.
 * Eliminates duplication between EnrollmentService and AdminEnrollmentService.
 */
object AthleteFactory {

    /**
     * Builds an [Athlete] from any [AthleteFieldsRequest] (enrollment or admin), avoiding the
     * per-service unpacking that was previously duplicated.
     */
    fun create(request: AthleteFieldsRequest, parent: Parent): Athlete = create(
        name = request.name,
        birthDate = request.birthDate,
        gender = request.gender,
        schoolYear = request.schoolYear,
        nif = request.nif,
        cc = request.cc,
        ccValidity = request.ccValidity,
        niss = request.niss,
        healthNumber = request.healthNumber,
        address = request.address,
        zipCode = request.zipCode,
        city = request.city,
        phone = request.phone,
        height = request.height,
        weight = request.weight,
        isCaldinhasStudent = request.isCaldinhasStudent,
        parent = parent,
    )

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
