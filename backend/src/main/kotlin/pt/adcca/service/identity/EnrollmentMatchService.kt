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
 * Only a CONFIDENT (strong-ID) match is reported to the public caller. NEAR_MISS matches are
 * suspicion-grade and handled silently server-side at enrollment time (recorded for admin review),
 * so they are collapsed to NONE here and never hinted to an unauthenticated caller.
 */
@Service
class EnrollmentMatchService(
    private val athleteMatchService: AthleteMatchService,
    private val enrollmentRepository: EnrollmentRepository,
    private val seasonRepository: SeasonRepository,
) {

    @Transactional(readOnly = true)
    fun check(request: AthleteMatchRequest): AthleteMatchResponse {
        val best = athleteMatchService.findBestMatch(
            cc = request.cc,
            nif = request.nif,
            name = request.name,
            birthDate = request.birthDate,
        )

        if (best == null || best.tier != MatchTier.CONFIDENT) {
            return AthleteMatchResponse.none()
        }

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
