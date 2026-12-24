package pt.adcca.service

import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.util.concurrent.ConcurrentHashMap
import org.springframework.stereotype.Component
import pt.adcca.error.Messages
import pt.adcca.error.TooManyRequestsException

/**
 * How often one number can be asked to pay, whoever asks: someone typing another person's number must
 * not make their phone ring all day. In memory is enough for the single instance; a restart forgets.
 */
@Component
class MbwayPhoneLimit(private val clock: Clock) {

    private val asked = ConcurrentHashMap<String, List<Instant>>()

    fun check(phone: String) {
        val now = clock.instant()
        val since = now.minus(WINDOW)
        asked.values.removeIf { times -> times.none { it.isAfter(since) } }
        var allowed = true
        asked.compute(phone) { _, times ->
            val recent = times.orEmpty().filter { it.isAfter(since) }
            allowed = recent.size < MAX_REQUESTS
            if (allowed) recent + now else recent
        }
        if (!allowed) throw TooManyRequestsException(Messages.PAYMENT_PHONE_LIMIT, WINDOW.toSeconds())
    }

    companion object {
        const val MAX_REQUESTS = 5
        val WINDOW: Duration = Duration.ofMinutes(30)
    }
}
