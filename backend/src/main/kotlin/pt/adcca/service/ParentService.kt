package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.ParentAthleteResponse
import pt.adcca.controller.dto.ParentDetailResponse
import pt.adcca.controller.dto.ParentListResponse
import pt.adcca.error.NotFoundException
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import java.util.UUID

@Service
class ParentService(
    private val parentRepository: ParentRepository,
    private val athleteRepository: AthleteRepository,
    private val enrollmentSubmissionRepository: EnrollmentSubmissionRepository,
) {

    @Transactional(readOnly = true)
    fun getParents(): List<ParentListResponse> {
        val parents = parentRepository.findAll()
        val allAthletes = athleteRepository.findAll()
        val athletesByParent = allAthletes.groupBy { it.parent.id }

        return parents.map { parent ->
            val parentAthletes = athletesByParent[parent.id] ?: emptyList()
            ParentListResponse(
                id = parent.id.toString(),
                name = parent.name,
                email = parent.email,
                phone = parent.phone,
                nif = parent.nif,
                relation = parent.relation.name,
                whatsAppConsent = parent.whatsAppConsent,
                athleteCount = parentAthletes.size,
                athleteNames = parentAthletes.map { it.name },
            )
        }
    }

    @Transactional(readOnly = true)
    fun getParentById(id: UUID): ParentDetailResponse {
        val parent = parentRepository.findById(id)
            .orElseThrow { NotFoundException("Encarregado de educação não encontrado: $id") }

        val athletes = athleteRepository.findByParentId(id)

        val athleteResponses = athletes.map { athlete ->
            val submissions = enrollmentSubmissionRepository.findByAthleteId(athlete.id!!)
            val activeEnrollments = submissions
                .flatMap { it.enrollments }
                .filter { it.status.name == "ACTIVE" }
            val activeSports = activeEnrollments.map { it.sport }.distinct()

            ParentAthleteResponse(
                id = athlete.id.toString(),
                name = athlete.name,
                birthDate = athlete.birthDate.toString(),
                gender = athlete.gender.name,
                schoolYear = athlete.schoolYear,
                activeSports = activeSports,
            )
        }

        return ParentDetailResponse(
            id = parent.id.toString(),
            name = parent.name,
            email = parent.email,
            phone = parent.phone,
            nif = parent.nif,
            cc = parent.cc,
            relation = parent.relation.name,
            whatsAppConsent = parent.whatsAppConsent,
            athletes = athleteResponses,
            createdAt = parent.createdAt.toString(),
        )
    }
}
