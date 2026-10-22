package pt.adcca.model.enums

/** What a member of a team's technical staff does there. OUTRO carries a free label. */
enum class StaffFunction {
    TREINADOR_PRINCIPAL,
    TREINADOR_ADJUNTO,
    TREINADOR_GR,
    PREPARADOR_FISICO,
    DELEGADO,
    FISIOTERAPEUTA,
    ENFERMEIRO,
    TEAM_MANAGER,
    ANALISTA,
    OUTRO,
    ;

    companion object {
        /**
         * What a STAFF person (someone without a login) can be. A STAFF person holds a set of
         * these roles and can only be given one of them on a team.
         */
        val STAFF_ROLES: Set<StaffFunction> =
            setOf(DELEGADO, FISIOTERAPEUTA, ENFERMEIRO, TREINADOR_ADJUNTO, TREINADOR_GR, OUTRO)
    }
}
