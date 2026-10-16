package pt.adcca.controller.dto

import java.math.BigDecimal
import java.time.LocalDate
import pt.adcca.model.LicenseLevel

/**
 * Common coach fields shared between create and update requests.
 *
 * The name is given either whole in [name] (split at the first space) or as [givenName] and
 * [familyName]; the parts win when both are sent.
 */
interface CoachFieldsRequest {
    val name: String?
    val givenName: String?
    val familyName: String?
    val birthDate: LocalDate?
    val sports: List<String>?
    val phone: String?
    val email: String?
    val nif: String?
    val cc: String?
    val ccValidity: LocalDate?
    val licenseNumber: String?
    val licenseLevel: LicenseLevel?
    val licenseValidUntil: LocalDate?
    val monthlyPayment: BigDecimal?
}
