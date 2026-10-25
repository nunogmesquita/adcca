package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.ForbiddenException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Athlete
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository

/**
 * Enforces that a parent self-service action targets only athletes the verified email owns.
 *
 * The verified email comes from a short-lived verification token issued after email-OTP
 * ([ParentVerificationTokenService]). Every gated action resolves the email from the token and
 * checks it against the target athlete's parent email (server-side; the UI check is not trusted).
 */
@Service
class ParentEnrollmentGuard(
    private val tokenService: ParentVerificationTokenService,
    private val athleteRepository: AthleteRepository,
    private val enrollmentRepository: EnrollmentRepository,
) {

    /** Resolves the verified email from a token, or throws 403 if missing/invalid/expired. */
    fun requireVerifiedEmail(token: String?): String =
        tokenService.verifiedEmailOrNull(token)
            ?: throw ForbiddenException(Messages.PARENT_VERIFICATION_REQUIRED)

    /**
     * For a public sign-up: verifies the token and that the parent email typed into the form is the
     * verified one, so nobody can enrol a child under another family's email.
     * @return the verified email
     */
    fun requireVerifiedFormEmail(token: String?, formEmail: String?): String {
        val email = requireVerifiedEmail(token)
        if (!email.equals(formEmail?.trim(), ignoreCase = true)) {
            throw BadRequestException(Messages.PARENT_EMAIL_NOT_VERIFIED)
        }
        return email
    }

    /**
     * Verifies the token and that the verified email owns [athleteId]. Throws 403 otherwise.
     * @return the verified email
     */
    @Transactional(readOnly = true)
    fun requireAthleteOwnership(token: String?, athleteId: UUID): String {
        val email = requireVerifiedEmail(token)
        val athlete = athleteRepository.findById(athleteId)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }
        if (!ownsAthlete(email, athlete)) {
            throw ForbiddenException(Messages.PARENT_NOT_OWNER)
        }
        return email
    }

    /**
     * Verifies the token and that the verified email owns the athlete of [enrollmentId]. Ownership is
     * the athlete's current parent, not whoever submitted the enrollment: after a change of guardian
     * the new parent manages every enrollment and the old one none.
     * @return the verified email
     */
    @Transactional(readOnly = true)
    fun requireEnrollmentOwnership(token: String?, enrollmentId: UUID): String {
        val email = requireVerifiedEmail(token)
        val enrollment = enrollmentRepository.findById(enrollmentId)
            .orElseThrow { NotFoundException(Messages.ENROLLMENT_NOT_FOUND.format(enrollmentId)) }
        if (!ownsAthlete(email, enrollment.athlete)) {
            throw ForbiddenException(Messages.PARENT_NOT_OWNER)
        }
        return email
    }

    /**
     * Lists the athletes owned by the verified email, archived ones included (for the "your children"
     * selector): an archived child can be renewed, and hiding it left the parent at a dead end after the
     * duplicate check had sent them to renewal.
     */
    @Transactional(readOnly = true)
    fun listOwnedAthletes(token: String?): List<Athlete> {
        val email = requireVerifiedEmail(token)
        return athleteRepository.findByParentEmail(email)
    }

    private fun ownsAthlete(email: String, athlete: Athlete): Boolean =
        athlete.parent.email.equals(email, ignoreCase = true)
}
