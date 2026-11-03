package pt.adcca.service

import pt.adcca.model.PlaybookChapter

/** The chapters a new caderno starts with: names and what they cover. The princípios are the team's to write. */
object PlaybookDefaults {

    fun chapters(): List<PlaybookChapter> = listOf(
        "identidade" to ("Identidade e estratégia" to "Quem somos e como queremos jogar"),
        "ofensiva" to ("Organização ofensiva" to "Como jogamos com bola"),
        "defensiva" to ("Organização defensiva" to "Como defendemos sem bola"),
        "saida" to ("Saída de bola e saída de pressão" to "Sair a jogar desde o guarda-redes"),
        "transicoes" to ("Transições" to "Recuperar e atacar, perder e pressionar"),
        "bp-ofensivas" to ("Bolas paradas ofensivas" to "Cantos, laterais, livres e pontapé de saída"),
        "bp-defensivas" to ("Bolas paradas defensivas" to "Defender cantos, laterais e livres"),
        "5x4" to ("5x4 e defesa do 5x4" to "Guarda-redes avançado: atacar e defender"),
    ).map { (id, names) -> PlaybookChapter(id = id, title = names.first, subtitle = names.second) }

    fun title(season: String) = "Caderno tático $season"
}
