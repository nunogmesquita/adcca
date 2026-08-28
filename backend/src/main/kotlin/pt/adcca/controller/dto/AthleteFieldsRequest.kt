package pt.adcca.controller.dto

import java.time.LocalDate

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
    val ccValidity: LocalDate?
    val niss: String?
    val healthNumber: String?
    val address: String?
    val zipCode: String?
    val city: String?
    val phone: String?
    val height: Int?
    val weight: Int?
    val isCaldinhasStudent: Boolean
}
