package pt.adcca.service

import java.security.SecureRandom
import java.util.Base64

/** Unguessable tokens for links that need no sign-in: 192 random bits, safe in a URL. */
object PrivateToken {

    private const val BYTES = 24
    private val random = SecureRandom()
    private val encoder = Base64.getUrlEncoder().withoutPadding()

    fun next(): String = encoder.encodeToString(ByteArray(BYTES).also(random::nextBytes))
}
