package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.CreateParentRequest
import pt.adcca.controller.dto.ParentAthleteResponse
import pt.adcca.controller.dto.ParentDetailResponse
import pt.adcca.controller.dto.ParentListResponse
import pt.adcca.controller.dto.UpdateParentRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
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

        return mapToDetailResponse(parent)
    }

    @Transactional
    fun createParent(request: CreateParentRequest): ParentDetailResponse {
        val normalizedEmail = request.email.trim().lowercase()

        if (parentRepository.findByEmail(normalizedEmail).isPresent) {
            throw BadRequestException("Já existe um encarregado com o email '$normalizedEmail'")
        }

        val parent = Parent(
            name = request.name.trim(),
            email = normalizedEmail,
            phone = request.phone?.ifBlank { null },
            nif = request.nif?.ifBlank { null },
            cc = request.cc?.ifBlank { null },
            relation = ParentRelation.valueOf(request.relation),
            whatsAppConsent = request.whatsAppConsent,
        )

        val saved = parentRepository.save(parent)
        return mapToDetailResponse(saved)
    }

    @Transactional
    fun updateParent(id: UUID, request: UpdateParentRequest): ParentDetailResponse {
        val parent = parentRepository.findById(id)
            .orElseThrow { NotFoundException("Encarregado de educação não encontrado: $id") }

        val normalizedEmail = request.email.trim().lowercase()

        // Check email uniqueness if changed
        if (normalizedEmail != parent.email) {
            if (parentRepository.findByEmail(normalizedEmail).isPresent) {
                throw BadRequestException("Já existe um encarregado com o email '$normalizedEmail'")
            }
        }

        parent.name = request.name.trim()
        parent.email = normalizedEmail
        parent.phone = request.phone?.ifBlank { null }
        parent.nif = request.nif?.ifBlank { null }
        parent.cc = request.cc?.ifBlank { null }
        parent.relation = ParentRelation.valueOf(request.relation)
        parent.whatsAppConsent = request.whatsAppConsent

        val saved = parentRepository.save(parent)
        return mapToDetailResponse(saved)
    }

    private fun mapToDetailResponse(parent: Parent): ParentDetailResponse {
        val athletes = athleteRepository.findByParentId(parent.id!!)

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
