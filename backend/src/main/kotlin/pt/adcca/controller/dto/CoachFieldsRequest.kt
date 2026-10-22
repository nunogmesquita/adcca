package pt.adcca.controller.dto

import java.math.BigDecimal
import java.time.LocalDate
import pt.adcca.model.UefaGrade

/** Common coach fields shared between create and update requests. */
interface CoachFieldsRequest {
    val fullName: String?
    val birthDate: LocalDate?
    val sports: List<String>?
    val phone: String?
    val email: String?
    val nif: String?
    val cc: String?
    val ccValidity: LocalDate?
    val iban: String?
    val tptdNumber: String?
    val tptdValidUntil: LocalDate?
    val uefaGrade: UefaGrade?
    val uefaValidUntil: LocalDate?
    val monthlyPayment: BigDecimal?
}
