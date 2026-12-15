package pt.adcca.service.identity

import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.HoldsIdDocument
import pt.adcca.model.enums.IdDocumentType

/**
 * The rules for an identity document number, by type.
 *
 * - Cartão de Cidadão: 8 digits, a check digit, 2 version characters and a last check digit
 *   ("12345678 9ZZ1"), spaces optional. A number typed or changed must also pass the card's check
 *   digit (the algorithm the State publishes); one already on file is left alone, so an old typo
 *   never blocks saving the rest of the record.
 * - Título de Residência: 6 to 12 letters or digits.
 * - Passaporte: 6 to 9 letters or digits (the ICAO limit is 9).
 *
 * Residence-permit and passport numbers are kept upper case without spaces or hyphens.
 */
object IdDocuments {
    private val CITIZEN_CARD = Regex("^\\d{8}\\s?[A-Z0-9]\\s?[A-Z0-9]{2}\\s?[A-Z0-9]$")
    private val RESIDENCE_PERMIT = Regex("^[A-Z0-9]{6,12}$")
    private val PASSPORT = Regex("^[A-Z0-9]{6,9}$")
    private const val CC_LENGTH = 12
    private const val LETTER_BASE = 10
    private const val DIGIT_FOLD = 9
    private const val MODULUS = 10

    /** The number as stored: null when blank; upper case, and for non-CC types without separators. */
    fun normalize(type: IdDocumentType, number: String?): String? {
        val trimmed = number?.trim()?.uppercase()?.ifBlank { null } ?: return null
        return if (type == IdDocumentType.CITIZEN_CARD) trimmed else trimmed.replace(Regex("[\\s-]"), "")
    }

    /** Whether [number] has the shape its type requires; the CC's check digit is [hasValidCheckDigit]. */
    fun hasValidFormat(type: IdDocumentType, number: String): Boolean = when (type) {
        IdDocumentType.CITIZEN_CARD -> CITIZEN_CARD.matches(number)
        IdDocumentType.RESIDENCE_PERMIT -> RESIDENCE_PERMIT.matches(number)
        IdDocumentType.PASSPORT -> PASSPORT.matches(number)
    }

    /** The Cartão de Cidadão check: from the right, every second value doubled; the sum ends in 0. */
    fun hasValidCheckDigit(ccNumber: String): Boolean {
        val chars = ccNumber.replace(" ", "").uppercase()
        if (chars.length != CC_LENGTH) return false
        var sum = 0
        var doubled = false
        for (c in chars.reversed()) {
            var value = when {
                c.isDigit() -> c.digitToInt()
                c in 'A'..'Z' -> c - 'A' + LETTER_BASE
                else -> return false
            }
            if (doubled) {
                value *= 2
                if (value > DIGIT_FOLD) value -= DIGIT_FOLD
            }
            sum += value
            doubled = !doubled
        }
        return sum % MODULUS == 0
    }

    fun invalidMessage(type: IdDocumentType): String = when (type) {
        IdDocumentType.CITIZEN_CARD -> Messages.CC_INVALID
        IdDocumentType.RESIDENCE_PERMIT -> Messages.RESIDENCE_PERMIT_INVALID
        IdDocumentType.PASSPORT -> Messages.PASSPORT_INVALID
    }

    /** Throws when a new or changed number breaks its type's rules; an unchanged one always passes. */
    fun requireValid(type: IdDocumentType, number: String?, previousType: IdDocumentType?, previousNumber: String?) {
        if (number == null) return
        if (type == previousType && number == previousNumber) return
        val ok = hasValidFormat(type, number) &&
            (type != IdDocumentType.CITIZEN_CARD || hasValidCheckDigit(number))
        if (!ok) throw BadRequestException(invalidMessage(type))
    }
}

/**
 * Sets this person's document, checking a new or changed number. A null [type] keeps the current one
 * (a form that does not ask it).
 */
fun HoldsIdDocument.setIdDocument(type: IdDocumentType?, number: String?) {
    val newType = type ?: idDocumentType
    val newNumber = IdDocuments.normalize(newType, number)
    IdDocuments.requireValid(newType, newNumber, idDocumentType, cc)
    idDocumentType = newType
    cc = newNumber
}

/** The same check for a person not saved yet: every number is new. */
fun IdDocuments.requireValidNew(type: IdDocumentType, number: String?) =
    requireValid(type, normalize(type, number), null, null)
