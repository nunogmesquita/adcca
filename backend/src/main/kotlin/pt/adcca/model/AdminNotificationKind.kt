package pt.adcca.model

/**
 * The kinds of item the admin bell lists, each with its own bell and email switch (see
 * [AdminNotificationPreference]). [label] titles the kind in the notification email. [inBadge] is
 * false for the informative kinds the badge never counted.
 */
enum class AdminNotificationKind(val label: String, val inBadge: Boolean = true) {
    DUPLICATES("Possíveis atletas duplicados"),
    CC_EXPIRY("CC de atletas a expirar"),
    TEAM_CC_EXPIRY("CC da equipa técnica a expirar"),
    GUARDIAN_CC_EXPIRY("CC de encarregados de educação a expirar"),
    WAITLIST("Em lista de espera"),
    CANCELLED_TO_SETTLE("Cancelamentos por acertar"),
    PARENT_ARCHIVED("Arquivados pelo encarregado de educação", inBadge = false),
    PARENT_REACTIVATED("Encarregados de educação reativados", inBadge = false),
    KITS_ABOVE_PRICE("Kits mais caros do que as peças"),
    UNPLACED("Atletas por distribuir pelas equipas", inBadge = false),
    PARENT_CHANGES("Alterações feitas pelos encarregados de educação"),
    EMAIL_CHANGE_REQUESTS("Pedidos de mudança de email"),
    SIBLING_CLAIMS("Irmãos declarados por confirmar"),
    COACH_CHILD_CLAIMS("Filhos de treinador por confirmar"),
    EDUCATOR_CHILD_CLAIMS("Filhos de educadores por confirmar"),
    GAMES_MISSING_RESULT("Jogos sem resultado"),
    CAMP_BILLING_GAPS("Faturação de férias e colónias por acertar"),
    CAMP_REFUNDS("Devoluções pendentes"),
    FERIAS_SIBLING_CLAIMS("Irmãos nas Férias por confirmar"),
    FERIAS_EDUCATOR_CLAIMS("Filhos de educadores nas Férias por confirmar"),
    SHOP_ORDERS("Encomendas da Loja por tratar"),
    SHOP_REFUNDS("Devoluções da Loja por fazer"),
}
