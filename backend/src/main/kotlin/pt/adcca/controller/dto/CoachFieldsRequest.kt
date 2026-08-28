package pt.adcca.controller.dto

import java.math.BigDecimal
import java.time.LocalDate

/**
 * Common coach fields shared between create and update requests.
 */
interface CoachFieldsRequest {
    val name: String
    val birthDate: LocalDate?
    val sports: List<String>?
    val phone: String?
    val email: String?
    val nif: String?
    val cc: String?
    val monthlyPayment: BigDecimal?
}
