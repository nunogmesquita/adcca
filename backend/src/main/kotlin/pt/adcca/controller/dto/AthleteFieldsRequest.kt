package pt.adcca.controller.dto

import java.time.LocalDate
import pt.adcca.model.enums.IdDocumentType

/**
 * Common athlete fields shared between enrollment and update requests.
 */
interface AthleteFieldsRequest {
    val name: String
    val birthDate: LocalDate
    val gender: String
    val schoolYear: String?
    val nif: String?
    val cc: String?
    val idDocumentType: IdDocumentType?
    val ccValidity: LocalDate?
    val address: String?
    val zipCode: String?
    val city: String?
    val phone: String?
    val height: Int?
    val weight: Int?
    val isCaldinhasStudent: Boolean

    /** Null leaves the athlete's answer as it is (a form that doesn't ask it); "no" for a new athlete. */
    val isEducatorChild: Boolean?
}
