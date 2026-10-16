package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.PrePersist
import jakarta.persistence.PreUpdate
import jakarta.persistence.Table
import java.time.Instant
import java.time.LocalDate
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

/** COACH may have a login; STAFF (a delegado, a physio...) never does. */
enum class CoachKind { COACH, STAFF }

/** The UEFA coaching licence grade. */
enum class UefaGrade { C, B, A, PRO }

@Entity
@Table(name = "coaches")
class Coach(

    /** Always "given family"; derived from the two name parts whenever they are set. */
    @Column(nullable = false)
    var name: String,

    @Column(name = "given_name", length = 100)
    var givenName: String? = null,

    @Column(name = "family_name", length = 100)
    var familyName: String? = null,

    @Column(name = "birth_date")
    var birthDate: LocalDate? = null,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    var sports: List<String> = emptyList(),

    @Column(length = 9)
    var phone: String? = null,

    @Column
    var email: String? = null,

    @Column(length = 9)
    var nif: String? = null,

    @Column(length = 14)
    var cc: String? = null,

    @Column(name = "cc_validity")
    var ccValidity: LocalDate? = null,

    @Column(name = "monthly_payment")
    var monthlyPayment: java.math.BigDecimal? = null,

    @Column(name = "cognito_sub", unique = true)
    var cognitoSub: String? = null,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    var kind: CoachKind = CoachKind.COACH,

    /** An inactive coach cannot sign in; their history stays. */
    @Column(nullable = false)
    var active: Boolean = true,

) : BaseEntity() {

    /** The TPTD (cédula de treinador): its number and the day it runs out. */
    @Column(name = "tptd_number", length = 30)
    var tptdNumber: String? = null

    @Column(name = "tptd_valid_until")
    var tptdValidUntil: LocalDate? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "uefa_grade", length = 10)
    var uefaGrade: UefaGrade? = null

    @Column(name = "uefa_valid_until")
    var uefaValidUntil: LocalDate? = null

    @Column(name = "invited_at")
    var invitedAt: Instant? = null

    /** First time the coach opened their own profile after signing in. */
    @Column(name = "activated_at")
    var activatedAt: Instant? = null

    @Column(name = "profile_completed_at")
    var profileCompletedAt: Instant? = null

    /**
     * Keeps the two name parts and [name] consistent. Rows written before the split (or by code
     * that only knows [name]) get their parts from it; otherwise [name] follows the parts.
     */
    @PrePersist
    @PreUpdate
    fun syncNames() {
        if (givenName.isNullOrBlank()) {
            val (given, family) = splitName(name)
            givenName = given
            familyName = family
        } else {
            name = fullName(givenName, familyName)
        }
    }

    companion object {
        /** The first word is the given name, the rest the family name. */
        fun splitName(full: String): Pair<String, String?> {
            val trimmed = full.trim()
            val given = trimmed.substringBefore(' ')
            val family = trimmed.substringAfter(' ', "").trim().ifEmpty { null }
            return given to family
        }

        fun fullName(given: String?, family: String?): String =
            listOfNotNull(given?.trim()?.ifEmpty { null }, family?.trim()?.ifEmpty { null }).joinToString(" ")
    }
}
