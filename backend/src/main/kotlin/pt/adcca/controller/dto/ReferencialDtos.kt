package pt.adcca.controller.dto

import pt.adcca.model.enums.ActionGrouping
import pt.adcca.model.enums.Nivel
import pt.adcca.model.enums.PlaySide

data class ReferencialMomentResponse(val code: String, val name: String)

data class ReferencialPrincipleResponse(
    val code: String,
    val name: String,
    val side: PlaySide,
    /** The first nível de desempenho it is taught at. */
    val nivel: Nivel,
    val fundamentos: List<String>,
)

data class ReferencialFundamentoResponse(
    val code: String,
    val name: String,
    val detail: String?,
    val side: PlaySide,
)

data class ReferencialActionResponse(val code: String, val name: String, val grouping: ActionGrouping)

data class ReferencialResponse(
    val moments: List<ReferencialMomentResponse>,
    val principles: List<ReferencialPrincipleResponse>,
    val fundamentos: List<ReferencialFundamentoResponse>,
    val actions: List<ReferencialActionResponse>,
)
