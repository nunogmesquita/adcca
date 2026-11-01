package pt.adcca.service.cc

import java.time.Instant
import java.time.temporal.ChronoUnit
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.CcRenewalRequestResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.repository.AthleteRepository
import pt.adcca.service.EmailService

/**
 * Emails an athlete's parent asking for a photo of the new CC and records when it was asked. The
 * timestamp is recorded even when email is disabled (local/staging), so the bell behaves the same;
 * [CcRenewalRequestResponse.emailSent] tells the admin whether a message actually went out.
 */
@Service
class CcRenewalService(
    private val athleteRepository: AthleteRepository,
    private val emailService: EmailService,
) {

    @Transactional
    fun request(athleteId: UUID): CcRenewalRequestResponse {
        val athlete = athleteRepository.findActiveById(athleteId)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }
        if (athlete.ccValidity == null) throw BadRequestException(Messages.CC_VALIDITY_MISSING)

        // The database keeps microseconds, so the answer matches what is read back later.
        val now = Instant.now().truncatedTo(ChronoUnit.MICROS)
        athlete.ccRenewalRequestedAt = now
        athleteRepository.save(athlete)

        val emailSent = emailService.sendCcRenewalRequest(athlete)
        return CcRenewalRequestResponse(requestedAt = now.toString(), emailSent = emailSent)
    }
}
