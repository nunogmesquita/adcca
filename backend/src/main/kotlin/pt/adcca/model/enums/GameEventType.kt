package pt.adcca.model.enums

/** What a line of the live-game log is. */
enum class GameEventType {
    // The clock
    KICKOFF, PAUSE, RESUME, END_HALF, FINISH,

    // Who is on court
    STARTER, SUBSTITUTION, RETURN,

    // What happens
    GOAL, SHOT, CORNER, FOUL, YELLOW, RED, GK_THROW, TIMEOUT, TRANSITION, GK_ADVANCED_START, GK_ADVANCED_END,
    SET_PIECE,

    // The tactic on court, with the clock
    TACTIC,

    // What the Observador records
    POSSESSION, RECOVERY, LOSS, DUEL, GK_ACTION,
    ;

    /** The outcomes an event of this type may carry (empty: none). */
    fun outcomes(mode: AnalysisMode): Set<String> = when (this) {
        GOAL -> setOf("JOGADA", "BOLA_PARADA", "CONTRA_ATAQUE", "PENALTI", "AUTOGOLO", "TRANSICAO", "CINCO_X_QUATRO")
        SHOT -> if (mode == AnalysisMode.ADVANCED) {
            setOf("ENQUADRADO", "FORA", "POSTE", "DEFESA_GR", "BLOQUEADO")
        } else {
            setOf("ENQUADRADO", "FORA")
        }
        CORNER -> setOf("DIREITO", "ESQUERDO")
        TRANSITION -> setOf("1X0", "2X0", "3X0", "2X1", "3X1", "3X2")
        SET_PIECE -> setOf("LIVRE", "LIVRE_10M", "PENALTI", "LINHA")
        POSSESSION -> setOf(
            "GOLO",
            "REMATE_ENQUADRADO",
            "REMATE_FORA",
            "BLOQUEADO",
            "BOLA_PARADA_GANHA",
            "PERDA",
        )
        DUEL -> setOf("GANHO", "PERDIDO")
        GK_ACTION -> setOf("DEFESA", "DEFESA_1X1", "SAIDA", "REPOSICAO_MAO", "REPOSICAO_PE")
        else -> emptySet()
    }

    /** A goal can be logged in one tap, with the rest filled in later. */
    val outcomeCanWait: Boolean
        get() = this == GOAL

    /** Whether the log line belongs to one of the two teams. */
    val hasTeam: Boolean
        get() = when (this) {
            GOAL, SHOT, CORNER, FOUL, YELLOW, RED, GK_THROW, TIMEOUT, TRANSITION,
            GK_ADVANCED_START, GK_ADVANCED_END, SET_PIECE, POSSESSION, RECOVERY, LOSS, DUEL, GK_ACTION,
            -> true
            else -> false
        }
}
