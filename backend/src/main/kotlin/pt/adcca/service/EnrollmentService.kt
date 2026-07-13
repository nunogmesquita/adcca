package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AthleteRequest
import pt.adcca.controller.dto.CreateEnrollmentRequest
import pt.adcca.controller.dto.EnrollmentSubmissionResponse
import pt.adcca.controller.dto.ParentRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import java.util.UUID

@Service
class EnrollmentService(
    private val parentRepository: ParentRepository,
    private val athleteRepository: AthleteRepository,
    private val activityRepository: ActivityRepository,
    private val enrollmentSubmissionRepository: EnrollmentSubmissionRepository,
    private val cognitoService: CognitoService,
) {

    @Transactional
    fun createEnrollment(request: CreateEnrollmentRequest): EnrollmentSubmissionResponse {
        // Validate consents
        if (!request.consentCancel || !request.consentData) {
            throw BadRequestException("Os consentimentos obrigatórios devem ser aceites")
        }

        // Resolve activities
        val activityIds = request.activityIds.map { id ->
            runCatching { UUID.fromString(id) }.getOrElse {
                throw BadRequestException("ID de atividade inválido: $id")
            }
        }
        val activities = activityRepository.findAllById(activityIds)
        if (activities.size != activityIds.size) {
            throw NotFoundException("Uma ou mais atividades não foram encontradas")
        }

        // Find or create parent
        val parent = findOrCreateParent(request.parent)

        // Create athlete
        val athlete = createAthlete(
            request = request.athlete,
            parent = parent,
        )

        // Create submission
        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = "2026/2027",
            hasSibling = request.hasSibling,
            isCoachChild = request.isCoachChild,
            consentCancel = request.consentCancel,
            consentData = request.consentData,
            consentImage = request.consentImage,
            observations = request.observations?.trim()?.ifBlank { null },
        )

        // Create individual enrollments
        val enrollments = activities.map { activity ->
            Enrollment(
                submission = submission,
                athlete = athlete,
                activity = activity,
            )
        }
        submission.enrollments.addAll(enrollments)

        val savedSubmission = enrollmentSubmissionRepository.save(submission)

        // Create Cognito account for parent (async-safe: won't fail the enrollment)
        val nameParts = parent.name.split(" ", limit = 2)
        cognitoService.createParentAccount(
            email = parent.email,
            givenName = nameParts.first(),
            familyName = nameParts.getOrElse(1) { "" },
        )

        return EnrollmentSubmissionResponse(
            submissionId = savedSubmission.id.toString(),
            enrollmentCount = enrollments.size,
            athleteName = athlete.name,
        )
    }

    private fun findOrCreateParent(request: ParentRequest): Parent {
        val normalizedEmail = request.email.trim().lowercase()
        val existing = parentRepository.findByEmail(normalizedEmail)

        return if (existing.isPresent) {
            val parent = existing.get()
            // Update parent data with latest submission info
            parent.name = request.name.trim()
            parent.phone = request.phone
            parent.nif = request.nif?.ifBlank { null }
            parent.cc = request.cc?.ifBlank { null }
            parent.relation = ParentRelation.valueOf(request.relation)
            parent.whatsAppConsent = request.whatsAppConsent
            parentRepository.save(parent)
        } else {
            val parent = Parent(
                name = request.name.trim(),
                email = normalizedEmail,
                phone = request.phone,
                nif = request.nif?.ifBlank { null },
                cc = request.cc?.ifBlank { null },
                relation = ParentRelation.valueOf(request.relation),
                whatsAppConsent = request.whatsAppConsent,
            )
            parentRepository.save(parent)
        }
    }

    private fun createAthlete(request: AthleteRequest, parent: Parent): Athlete {
        val athlete = Athlete(
            name = request.name.trim(),
            birthDate = request.birthDate,
            gender = Gender.valueOf(request.gender),
            schoolYear = request.schoolYear,
            nif = request.nif?.ifBlank { null },
            cc = request.cc?.ifBlank { null },
            niss = request.niss?.ifBlank { null },
            healthNumber = request.healthNumber?.ifBlank { null },
            address = request.address?.trim()?.ifBlank { null },
            zipCode = request.zipCode?.trim()?.ifBlank { null },
            city = request.city?.trim()?.ifBlank { null },
            phone = request.phone?.ifBlank { null },
            height = request.height,
            weight = request.weight,
            isCaldinhasStudent = request.isCaldinhasStudent,
            parent = parent,
        )
        return athleteRepository.save(athlete)
    }
}
