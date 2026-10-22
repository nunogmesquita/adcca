package pt.adcca.service

import java.math.BigInteger

/** Portuguese IBANs: PT50 and 21 digits, with the mod-97 check of ISO 13616. */
object PtIban {
    private val FORMAT = Regex("^PT50\\d{21}$")
    private val SEPARATORS = Regex("\\s")
    private const val COUNTRY_AND_CHECK_LENGTH = 4
    private const val LETTER_OFFSET = 10
    private const val MODULUS = 97L

    /** Spaces removed and letters upper-cased, which is how an IBAN is stored. */
    fun normalize(raw: String): String = raw.replace(SEPARATORS, "").uppercase()

    fun isValid(raw: String): Boolean {
        val iban = normalize(raw)
        if (!FORMAT.matches(iban)) return false
        val rearranged = iban.substring(COUNTRY_AND_CHECK_LENGTH) + iban.substring(0, COUNTRY_AND_CHECK_LENGTH)
        val digits = rearranged.asIterable().joinToString("") {
            if (it.isLetter()) (it - 'A' + LETTER_OFFSET).toString() else it.toString()
        }
        return BigInteger(digits).mod(BigInteger.valueOf(MODULUS)) == BigInteger.ONE
    }
}
