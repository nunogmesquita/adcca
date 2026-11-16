package pt.adcca.controller.dto

import java.math.BigDecimal
import java.time.LocalDate
import pt.adcca.model.TptdGrade
import pt.adcca.model.UefaGrade
import pt.adcca.model.enums.Gender

/** Common coach fields shared between create and update requests. */
interface CoachFieldsRequest {
    val fullName: String?
    val birthDate: LocalDate?
    val gender: Gender?
    val sports: List<String>?
    val phone: String?
    val email: String?
    val nif: String?
    val cc: String?
    val ccValidity: LocalDate?
    val iban: String?
    val address: String?
    val postalCode: String?
    val city: String?
    val profession: String?
    val tptdNumber: String?
    val tptdGrade: TptdGrade?
    val tptdValidity: LocalDate?
    val uefaGrade: UefaGrade?
    val monthlyPayment: BigDecimal?
    val securityManager: Boolean?
}
