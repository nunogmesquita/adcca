package pt.adcca.service

import pt.adcca.model.enums.AgeBand

/** Which tests each escalão runs, from the spec's equipment-free battery. */
object FitnessBattery {
    const val RSA_BEST = "RSA_MELHOR"
    const val RSA_MEAN = "RSA_MEDIA"
    const val RSA_DECREMENT = "RSA_DECREMENTO"

    private val GROWTH = listOf("ALTURA", "PESO")
    private val MOVEMENT_QUALITY = listOf("PRANCHA", "FLEXOES", "EQUILIBRIO", "ATERRAGEM")
    private val COORDINATION = listOf("KTK_SALTOS")
    private val SPRINTS = listOf("SPRINT_10", "SPRINT_20", "SPRINT_40")
    private val CHANGE_OF_DIRECTION = listOf("T505_ESQ", "T505_DIR")
    private val REPEATED_SPRINTS = listOf(RSA_MEAN)
    private val GOALKEEPER = listOf(
        "GR_POSTE_A_POSTE",
        "GR_ABERTURA",
        "GR_LANCAMENTO_CURTO",
        "GR_LANCAMENTO_MEDIO",
        "GR_LANCAMENTO_LONGO",
    )

    /**
     * Tests futsal no longer offers, each measuring what another one kept already does. What was
     * recorded with them stays.
     */
    val RETIRED = listOf("FIET", "CMJ", RSA_BEST, RSA_DECREMENT, "SPRINT_5", "T505", "KTK")

    fun of(band: AgeBand): List<String> = GROWTH + when {
        band >= AgeBand.U13 -> SPRINTS + listOf("SALTO_HORIZONTAL") + CHANGE_OF_DIRECTION + REPEATED_SPRINTS +
            listOf("YOYO_IR1") + MOVEMENT_QUALITY + GOALKEEPER
        band == AgeBand.U11 -> listOf("SPRINT_10", "SPRINT_40", "SALTO_HORIZONTAL") + COORDINATION + MOVEMENT_QUALITY
        else -> listOf("SPRINT_10", "SPRINT_40", "SALTO_HORIZONTAL") + COORDINATION
    }
}
