package pt.adcca.config

import org.springframework.boot.context.properties.ConfigurationProperties

/** What the ofício letterhead prints around the crest, and the place written before the date. */
@ConfigurationProperties(prefix = "app.letterhead")
data class LetterheadProperties(
    val name: String = "ASSOCIAÇÃO DESPORTIVA COLÉGIO DAS CALDINHAS",
    val motto: String = "Mais, Mais Mais!",
    val place: String = "Vila Nova de Famalicão",
    val footerLines: List<String> = emptyList(),
)
