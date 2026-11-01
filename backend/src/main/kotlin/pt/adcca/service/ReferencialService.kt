package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.ReferencialActionResponse
import pt.adcca.controller.dto.ReferencialFundamentoResponse
import pt.adcca.controller.dto.ReferencialMomentResponse
import pt.adcca.controller.dto.ReferencialPrincipleResponse
import pt.adcca.controller.dto.ReferencialResponse
import pt.adcca.repository.ReferencialActionRepository
import pt.adcca.repository.ReferencialFundamentoRepository
import pt.adcca.repository.ReferencialMomentRepository
import pt.adcca.repository.ReferencialPrincipleRepository

/** The vocabulary shared by exercises, sessions and match events. */
@Service
class ReferencialService(
    private val momentRepository: ReferencialMomentRepository,
    private val principleRepository: ReferencialPrincipleRepository,
    private val fundamentoRepository: ReferencialFundamentoRepository,
    private val actionRepository: ReferencialActionRepository,
) {

    @Transactional(readOnly = true)
    fun referencial() = ReferencialResponse(
        moments = momentRepository.findAllByOrderByPosition().map { ReferencialMomentResponse(it.code, it.name) },
        principles = principleRepository.findAllWithFundamentos().map { principle ->
            ReferencialPrincipleResponse(
                code = principle.code,
                name = principle.name,
                side = principle.side,
                nivel = principle.nivel,
                fundamentos = principle.fundamentos.sortedBy { it.position }.map { it.code },
            )
        },
        fundamentos = fundamentoRepository.findAllByOrderByPosition()
            .map { ReferencialFundamentoResponse(it.code, it.name, it.detail, it.side) },
        actions = actionRepository.findAllByOrderByPosition()
            .map { ReferencialActionResponse(it.code, it.name, it.grouping) },
    )
}
