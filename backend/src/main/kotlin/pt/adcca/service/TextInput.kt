package pt.adcca.service

import pt.adcca.error.BadRequestException

/** The text without the spaces around it, or null when nothing is left. */
fun String?.trimToNull(): String? = this?.trim()?.ifEmpty { null }

/** [value] trimmed, or null when blank. One longer than [max] characters is refused with [message]. */
fun limitedText(value: String?, max: Int, message: String): String? {
    val text = value.trimToNull()
    if (text != null && text.length > max) throw BadRequestException(message)
    return text
}
