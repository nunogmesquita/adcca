package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import java.time.Instant

/**
 * A short-lived, hashed one-time code proving a parent controls an email. The plaintext code is
 * never stored — only its BCrypt hash. Rows are purged after expiry by a scheduled cleanup job.
 */
@Entity
@Table(name = "otp_challenges")
class OtpChallenge(

    @Column(nullable = false, length = 255)
    var email: String,

    @Column(name = "code_hash", nullable = false, length = 100)
    var codeHash: String,

    @Column(name = "expires_at", nullable = false)
    var expiresAt: Instant,

    @Column(nullable = false)
    var attempts: Int = 0,

    @Column(nullable = false)
    var consumed: Boolean = false,

) : BaseEntity()
