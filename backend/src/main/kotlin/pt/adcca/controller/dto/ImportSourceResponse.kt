package pt.adcca.controller.dto

import java.util.UUID

/** A team whose Caderno tático, Aquecimento or Funções another team of the same sport can import. */
data class ImportSourceResponse(
    val teamId: UUID,
    val teamName: String,
    val level: String,
    val season: String,
    /** The team's staff, by name, so a colleague's team can be told apart. */
    val coaches: List<String>,
)
