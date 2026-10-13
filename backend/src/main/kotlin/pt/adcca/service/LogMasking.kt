package pt.adcca.service

/**
 * An email address for a log line: the first character and the domain ("j***@gmail.com"). Enough
 * to tell deliveries apart and to search for a family, without writing the full address of every
 * parent into CloudWatch.
 */
fun maskEmail(email: String?): String {
    if (email.isNullOrBlank()) return "-"
    val at = email.indexOf('@')
    if (at <= 0) return "***"
    return "${email.first()}***${email.substring(at)}"
}
