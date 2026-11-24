package pt.adcca.controller.dto.validation

import jakarta.validation.Constraint
import jakarta.validation.ConstraintValidator
import jakarta.validation.ConstraintValidatorContext
import jakarta.validation.Payload
import kotlin.reflect.KClass
import pt.adcca.error.Messages

/**
 * A Portuguese NIF: nine digits whose last one is the mod-11 check digit, as the SPA checks it.
 * Blank or null passes: whether the field is required is said by its own constraint.
 */
@Target(AnnotationTarget.FIELD, AnnotationTarget.VALUE_PARAMETER)
@Retention(AnnotationRetention.RUNTIME)
@Constraint(validatedBy = [PtNifValidator::class])
annotation class PtNif(
    val message: String = Messages.NIF_INVALID,
    val groups: Array<KClass<*>> = [],
    val payload: Array<KClass<out Payload>> = [],
)

class PtNifValidator : ConstraintValidator<PtNif, String?> {
    override fun isValid(value: String?, context: ConstraintValidatorContext?): Boolean =
        value.isNullOrBlank() || PtNifs.isValid(value)
}

object PtNifs {
    private val NINE_DIGITS = Regex("^[1-9]\\d{8}$")
    private const val MODULUS = 11
    private const val WEIGHTS_FROM = 9

    fun isValid(nif: String): Boolean {
        if (!NINE_DIGITS.matches(nif)) return false
        val digits = nif.map { it.digitToInt() }
        val sum = (0 until digits.size - 1).sumOf { digits[it] * (WEIGHTS_FROM - it) }
        val remainder = sum % MODULUS
        val check = if (remainder < 2) 0 else MODULUS - remainder
        return digits.last() == check
    }
}
