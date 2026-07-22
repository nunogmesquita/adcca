package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AthleteRequest
import pt.adcca.controller.dto.CreateEnrollmentRequest
import pt.adcca.controller.dto.EnrollmentSubmissionResponse
import pt.adcca.error.BadRequestException
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.SeasonRepository

@Service
class EnrollmentService(
    private val parentService: ParentService,
    private val athleteRepository: AthleteRepository,
    private val enrollmentSubmissionRepository: EnrollmentSubmissionRepository,
    private val cognitoService: CognitoService,
    private val seasonRepository: SeasonRepository,
    private val activityRepository: ActivityRepository,
) {

    @Transactional
    fun createEnrollment(request: CreateEnrollmentRequest): EnrollmentSubmissionResponse {
        if (!request.consentCancel || !request.consentData) {
            throw BadRequestException("Os consentimentos obrigatórios devem ser aceites")
        }

        val parent = parentService.findOrCreate(
            email = request.parent.email,
            name = request.parent.name,
            phone = request.parent.phone,
            nif = request.parent.nif,
            cc = request.parent.cc,
            ccValidity = request.parent.ccValidity,
            relation = ParentRelation.valueOf(request.parent.relation),
            whatsAppConsent = request.parent.whatsAppConsent,
        )

        val athlete = createAthlete(request = request.athlete, parent = parent)

        val activeSeason = seasonRepository.findByIsActiveTrue()
            .orElseThrow { BadRequestException("Nenhuma época ativa definida") }

        val submission = buildSubmission(request, athlete, parent, activeSeason.name)
        val savedSubmission = enrollmentSubmissionRepository.save(submission)

        createCognitoAccount(parent.name, parent.email)

        return EnrollmentSubmissionResponse(
            submissionId = savedSubmission.id.toString(),
            enrollmentCount = submission.enrollments.size,
            athleteName = athlete.name,
        )
    }

    private fun buildSubmission(
        request: CreateEnrollmentRequest,
        athlete: Athlete,
        parent: Parent,
        season: String,
    ): EnrollmentSubmission {
        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = season,
            hasSibling = request.hasSibling,
            isCoachChild = request.isCoachChild,
            consentCancel = request.consentCancel,
            consentData = request.consentData,
            consentImage = request.consentImage,
            observations = request.observations?.trim()?.ifBlank { null },
        )

        val enrollments = request.selections.map { sel ->
            val activity = activityRepository.findBySeasonAndSportAndLevel(
                season = season,
                sport = sel.sport,
                level = sel.level,
            ).firstOrNull()
                ?: throw BadRequestException(
                    "Atividade não encontrada para ${sel.sport} / ${sel.level} na época $season",
                )
            Enrollment(
                submission = submission,
                athlete = athlete,
                sport = sel.sport,
                level = sel.level,
                activity = activity,
            )
        }
        submission.enrollments.addAll(enrollments)
        return submission
    }

    private fun createCognitoAccount(name: String, email: String) {
        val nameParts = name.split(" ", limit = 2)
        cognitoService.createParentAccount(
            email = email,
            givenName = nameParts.first(),
            familyName = nameParts.getOrElse(1) { "" },
        )
    }

    private fun createAthlete(request: AthleteRequest, parent: Parent): Athlete {
        val athlete = Athlete(
            name = request.name.trim(),
            birthDate = request.birthDate,
            gender = Gender.valueOf(request.gender),
            schoolYear = request.schoolYear,
            nif = request.nif?.ifBlank { null },
            cc = request.cc?.ifBlank { null },
            ccValidity = request.ccValidity,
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
