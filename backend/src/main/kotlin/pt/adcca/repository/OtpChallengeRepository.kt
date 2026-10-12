package pt.adcca.repository

import jakarta.persistence.LockModeType
import java.time.Instant
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Lock
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import pt.adcca.model.OtpChallenge

interface OtpChallengeRepository : JpaRepository<OtpChallenge, UUID> {

    /** The most recent, still-usable challenge for an email (not consumed, not expired). */
    fun findFirstByEmailAndConsumedFalseOrderByCreatedAtDesc(email: String): OtpChallenge?

    /**
     * Same as [findFirstByEmailAndConsumedFalseOrderByCreatedAtDesc], but row-locked so concurrent
     * confirm attempts serialize on the attempt counter instead of all reading the same value.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    fun findFirstForUpdateByEmailAndConsumedFalseOrderByCreatedAtDesc(email: String): OtpChallenge?

    @Modifying
    @Query("DELETE FROM OtpChallenge o WHERE o.email = :email")
    fun deleteByEmail(@Param("email") email: String)

    @Modifying
    @Query("DELETE FROM OtpChallenge o WHERE o.expiresAt < :now")
    fun deleteExpired(@Param("now") now: Instant): Int
}
