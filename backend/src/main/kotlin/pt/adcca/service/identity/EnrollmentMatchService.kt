package pt.adcca.service.identity

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AthleteMatchRequest
import pt.adcca.controller.dto.AthleteMatchResponse
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.SeasonRepository

/**
 * Public duplicate-check orchestration for the enrollment form. Wraps [AthleteMatchService] with
 * the enrollment/season lookups that decide how the frontend should route, and produces a
 * PII-free response.
 *
 * Reported to the public caller: a CONFIDENT (strong-ID) match, or the same full name and birth
 * date (after normalization), which a stranger could not guess without knowing the child. Other
 * NEAR_MISS matches (first and last name only, e.g. a different middle name) stay silent here and
 * are recorded for admin review at enrollment time. Continuing only leads to the renewal flow,
 * which verifies the family before showing anything.
 */
@Service
class EnrollmentMatchService(
    private val athleteMatchService: AthleteMatchService,
    private val enrollmentRepository: EnrollmentRepository,
    private val seasonRepository: SeasonRepository,
) {

    @Transactional(readOnly = true)
    fun check(request: AthleteMatchRequest): AthleteMatchResponse {
        val fullName = IdentityNormalizer.normalizeName(request.name)
        val best = athleteMatchService.findMatches(
            cc = request.cc,
            nif = request.nif,
            name = request.name,
            birthDate = request.birthDate,
        ).firstOrNull {
            // A public endpoint: a NIF or CC alone must not tell a stranger that a child trains here.
            // The family knows the birth date, so it is asked to match too.
            val sameBirthDate = request.birthDate != null && it.athlete.birthDate == request.birthDate
            val sameName = fullName != null && IdentityNormalizer.normalizeName(it.athlete.name) == fullName
            sameBirthDate && (it.tier == MatchTier.CONFIDENT || sameName)
        } ?: return AthleteMatchResponse.none()

        val athleteId = best.athlete.id!!
        val hasPriorEnrollment = enrollmentRepository.findByAthleteId(athleteId).isNotEmpty()
        // An archived athlete has nothing live, but say so explicitly: the parent must be sent to renew.
        val alreadyEnrolledThisSeason = best.athlete.deletedAt == null && seasonRepository.findByIsActiveTrue()
            .map { enrollmentRepository.findActiveByAthleteIdAndSeason(athleteId, it.name).isNotEmpty() }
            .orElse(false)

        return AthleteMatchResponse(
            tier = MatchTier.CONFIDENT.name,
            hasPriorEnrollment = hasPriorEnrollment,
            alreadyEnrolledThisSeason = alreadyEnrolledThisSeason,
        )
    }
}
