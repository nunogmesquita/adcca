package pt.adcca.service

import pt.adcca.model.enums.AgeBand

/** Which tests each escalão runs, from the spec's equipment-free battery. */
object FitnessBattery {
    const val RSA_BEST = "RSA_MELHOR"
    const val RSA_MEAN = "RSA_MEDIA"
    const val RSA_DECREMENT = "RSA_DECREMENTO"

    private val GROWTH = listOf("ALTURA", "PESO")
    private val MOVEMENT_QUALITY = listOf("PRANCHA", "FLEXOES", "EQUILIBRIO", "ATERRAGEM")
    private val COORDINATION = listOf("KTK", "KTK_SALTOS")
    private val SPRINTS = listOf("SPRINT_5", "SPRINT_10", "SPRINT_20")
    private val CHANGE_OF_DIRECTION = listOf("T505_ESQ", "T505_DIR")
    private val REPEATED_SPRINTS = listOf(RSA_BEST, RSA_MEAN)
    private val GOALKEEPER = listOf(
        "GR_POSTE_A_POSTE",
        "GR_ABERTURA",
        "GR_LANCAMENTO_CURTO",
        "GR_LANCAMENTO_MEDIO",
        "GR_LANCAMENTO_LONGO",
    )

    fun of(band: AgeBand): List<String> = GROWTH + when {
        band >= AgeBand.U15 -> older(listOf("FIET", "YOYO_IR1"))
        band == AgeBand.U13 -> older(listOf("YOYO_IR1"))
        band == AgeBand.U11 -> listOf("SPRINT_10", "SALTO_HORIZONTAL", "CMJ") + COORDINATION + MOVEMENT_QUALITY
        else -> listOf("SPRINT_10", "SALTO_HORIZONTAL") + COORDINATION
    }

    private fun older(endurance: List<String>) = SPRINTS + listOf("CMJ", "SALTO_HORIZONTAL") +
        CHANGE_OF_DIRECTION + REPEATED_SPRINTS + endurance + MOVEMENT_QUALITY + GOALKEEPER
}
