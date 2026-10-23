package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Id
import jakarta.persistence.Table
import java.time.Instant

/**
 * Wrong verification codes entered for one (normalized) email since [windowStart]. Survives new
 * code requests, so the attempt cap cannot be reset by asking for another code.
 */
@Entity
@Table(name = "otp_failures")
class OtpFailure(

    @Id
    @Column(nullable = false, length = 255)
    var email: String,

    @Column(nullable = false)
    var failures: Int = 0,

    @Column(name = "window_start", nullable = false)
    var windowStart: Instant,

    /** Set once [failures] reaches the cap; codes can neither be requested nor confirmed until then. */
    @Column(name = "locked_until")
    var lockedUntil: Instant? = null,
)
