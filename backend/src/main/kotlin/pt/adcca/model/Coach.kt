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
import pt.adcca.model.enums.Gender

/** COACH may have a login; STAFF (a delegado, a physio...) never does. */
enum class CoachKind { COACH, STAFF }

/** The UEFA coaching licence grade. */
enum class UefaGrade { C, B, A, PRO }

/** The grade of the TPTD (cédula de treinador). */
enum class TptdGrade { GRAU_I, GRAU_II, GRAU_III, GRAU_IV }

@Entity
@Table(name = "coaches")
class Coach(

    /** Short form, "first last"; derived from [fullName] whenever that is set. */
    @Column(nullable = false)
    var name: String,

    /** What the person is called in full; the source of [name] and of the Cognito name parts. */
    @Column(name = "full_name", nullable = false)
    var fullName: String = "",

    @Column(name = "birth_date")
    var birthDate: LocalDate? = null,

    /** Treinador or Treinadora. Required for a new person; older records may not have it yet. */
    @Enumerated(EnumType.STRING)
    @Column(length = 1)
    var gender: Gender? = null,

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

    /** Normalised: no spaces, upper case. */
    @Column(length = 25)
    var iban: String? = null,

    @Column(length = 255)
    var address: String? = null,

    @Column(name = "postal_code", length = 8)
    var postalCode: String? = null,

    @Column(length = 100)
    var city: String? = null,

    @Column(length = 100)
    var profession: String? = null,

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

    /** The TPTD (cédula de treinador): its number, grade and validity. */
    @Column(name = "tptd_number", length = 30)
    var tptdNumber: String? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "tptd_grade", length = 10)
    var tptdGrade: TptdGrade? = null

    @Column(name = "tptd_validity")
    var tptdValidity: LocalDate? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "uefa_grade", length = 10)
    var uefaGrade: UefaGrade? = null

    /** A Gestor de Segurança, whatever their kind or sports. Not a function on a team. */
    @Column(name = "security_manager", nullable = false)
    var securityManager: Boolean = false

    @Column(name = "invited_at")
    var invitedAt: Instant? = null

    /** First time the coach opened their own profile after signing in. */
    @Column(name = "activated_at")
    var activatedAt: Instant? = null

    @Column(name = "profile_completed_at")
    var profileCompletedAt: Instant? = null

    /** The first word of [fullName]. */
    val givenName: String? get() = splitName(fullName).first.ifEmpty { null }

    /** The last word of [fullName]; none for a single-word name. */
    val familyName: String? get() = splitName(fullName).second

    /**
     * Keeps [fullName] and [name] consistent. Rows written by code that only knows [name] get
     * their full name from it; otherwise [name] follows [fullName].
     */
    @PrePersist
    @PreUpdate
    fun syncNames() {
        if (fullName.isBlank()) fullName = name
        fullName = fullName.trim().replace(WHITESPACE, " ")
        val (given, family) = splitName(fullName)
        name = listOfNotNull(given.ifEmpty { null }, family).joinToString(" ")
    }

    companion object {
        private val WHITESPACE = Regex("\\s+")

        /** The first word is the given name, the last word the family name. */
        fun splitName(full: String): Pair<String, String?> {
            val words = full.trim().split(WHITESPACE).filter { it.isNotEmpty() }
            val given = words.firstOrNull().orEmpty()
            val family = if (words.size > 1) words.last() else null
            return given to family
        }
    }
}
