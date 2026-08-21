package pt.adcca.model.enums

enum class SchoolYear {
    VERDES,
    LARANJAS,
    AMARELOS,
    AZUIS,
    VERMELHOS,
    ANO_1,
    ANO_2,
    ANO_3,
    ANO_4,
    ANO_5,
    ANO_6,
    ANO_7,
    ANO_8,
    ANO_9,
    ANO_10,
    ANO_11,
    ANO_12,
    ANO_FAC_1,
    ;

    companion object {
        private val PROGRESSION = entries.toList()

        /**
         * Returns the next school year in the progression, or null if already at the last one.
         * Returns null for unknown/null input.
         */
        fun next(current: String?): String? {
            if (current.isNullOrBlank()) return null
            val currentEnum = entries.find { it.name == current } ?: return null
            val idx = PROGRESSION.indexOf(currentEnum)
            return if (idx < PROGRESSION.lastIndex) PROGRESSION[idx + 1].name else null
        }
    }
}
