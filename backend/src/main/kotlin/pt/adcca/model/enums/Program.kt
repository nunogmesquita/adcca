package pt.adcca.model.enums

/**
 * Defines the program an activity belongs to.
 * - REGULAR: standard weekly activities (Futsal, Voleibol, Xadrez, etc.)
 * - HOOPI: Wednesday afternoon program (Programa de Desenvolvimento Integral)
 */
enum class Program(val displayName: String) {
    REGULAR("Atividades Regulares"),
    HOOPI("Projeto Hoopi"),
}
