package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.CoachResponse
import pt.adcca.controller.dto.UpdateCoachRequest
import pt.adcca.error.NotFoundException
import pt.adcca.repository.CoachRepository
import java.util.UUID

@Service
class CoachService(private val coachRepository: CoachRepository) {

    @Transactional(readOnly = true)
    fun getCoachById(id: UUID): CoachResponse {
        val coach = coachRepository.findById(id)
            .orElseThrow { NotFoundException("Treinador não encontrado: $id") }
        return coach.toResponse()
    }

    @Transactional
    fun updateCoach(id: UUID, request: UpdateCoachRequest): CoachResponse {
        val coach = coachRepository.findById(id)
            .orElseThrow { NotFoundException("Treinador não encontrado: $id") }
        coach.name = request.name.trim()
        coach.birthDate = request.birthDate
        coach.specialities = request.specialities ?: emptyList()
        coach.phone = request.phone?.ifBlank { null }
        coach.email = request.email?.ifBlank { null }
        coach.nif = request.nif?.ifBlank { null }
        coach.cc = request.cc?.ifBlank { null }
        coach.monthlyPayment = request.monthlyPayment
        return coachRepository.save(coach).toResponse()
    }

    @Transactional
    fun deleteCoach(id: UUID) {
        if (!coachRepository.existsById(id)) throw NotFoundException("Treinador não encontrado: $id")
        coachRepository.deleteById(id)
    }
}

private fun pt.adcca.model.Coach.toResponse() = CoachResponse(
    id = id.toString(),
    name = name,
    birthDate = birthDate?.toString(),
    specialities = specialities,
    phone = phone,
    email = email,
    nif = nif,
    cc = cc,
    monthlyPayment = monthlyPayment,
)
