package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository

/** The parent (and, for an existing athlete, the athlete) a public summer-programme sign-up is for. */
data class PublicSubmitter(val parentId: UUID, val athleteId: UUID?)

/**
 * Resolves who a public colónias / férias enrollment is for.
 *
 * - An existing ADCCA athlete may only be enrolled by its parent: the request must carry an email
 *   verification token for the athlete's own parent, and the enrollment is billed to that parent.
 * - A new child needs the parent's details and a verification token for the parent's email, which
 *   must be the one typed into the form; an existing parent with that email is reused without being
 *   overwritten ([ParentService.findOrCreateForVerifiedSubmission]).
 */
@Component
class PublicSubmitterResolver(
    private val parentService: ParentService,
    private val parentEnrollmentGuard: ParentEnrollmentGuard,
    private val athleteRepository: AthleteRepository,
) {

    @Transactional
    fun resolve(
        verificationToken: String?,
        athleteId: String?,
        parentName: String?,
        parentEmail: String?,
        parentPhone: String?,
    ): PublicSubmitter {
        if (!athleteId.isNullOrBlank()) {
            val id = UUID.fromString(athleteId)
            parentEnrollmentGuard.requireAthleteOwnership(verificationToken, id)
            val athlete = athleteRepository.findById(id)
                .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(id)) }
            return PublicSubmitter(parentId = athlete.parent.id!!, athleteId = id)
        }
        if (parentName.isNullOrBlank() || parentEmail.isNullOrBlank()) {
            throw BadRequestException(Messages.PARENT_DATA_REQUIRED)
        }
        val verifiedEmail = parentEnrollmentGuard.requireVerifiedFormEmail(verificationToken, parentEmail)
        val parent = parentService.findOrCreateForVerifiedSubmission(
            verifiedEmail = verifiedEmail,
            name = parentName,
            phone = parentPhone,
            nif = null,
            cc = null,
            ccValidity = null,
            // The summer forms don't ask for the relation; OUTRO is neutral and admins can correct it.
            relation = ParentRelation.OUTRO,
            whatsAppConsent = false,
        )
        return PublicSubmitter(parentId = parent.id!!, athleteId = null)
    }
}
