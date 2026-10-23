package pt.adcca.repository

import jakarta.persistence.LockModeType
import java.time.Instant
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Lock
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import pt.adcca.model.OtpFailure

interface OtpFailureRepository : JpaRepository<OtpFailure, String> {

    /** Creates the email's row if missing, so concurrent failures can then lock the same row. */
    @Modifying
    @Query(
        value = "INSERT INTO otp_failures (email, failures, window_start) VALUES (:email, 0, :now) " +
            "ON CONFLICT (email) DO NOTHING",
        nativeQuery = true,
    )
    fun insertIfAbsent(@Param("email") email: String, @Param("now") now: Instant)

    /** Row-locked read, so concurrent wrong codes for one email count one after the other. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT f FROM OtpFailure f WHERE f.email = :email")
    fun findForUpdate(@Param("email") email: String): OtpFailure?

    /** Rows whose window has passed and that hold no running lock. */
    @Modifying
    @Query(
        "DELETE FROM OtpFailure f WHERE f.windowStart < :windowCutoff " +
            "AND (f.lockedUntil IS NULL OR f.lockedUntil < :now)",
    )
    fun deleteStale(@Param("windowCutoff") windowCutoff: Instant, @Param("now") now: Instant): Int
}
