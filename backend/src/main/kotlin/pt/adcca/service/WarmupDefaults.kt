package pt.adcca.service

import pt.adcca.model.WarmupBlock
import pt.adcca.model.WarmupContent
import pt.adcca.model.enums.AgeBand

/** The warm-up a team starts from: 11+ Kids to U11, 11+ from U13, and the goalkeepers' own track. */
@Suppress("MagicNumber") // The minutes of each block are the content here.
object WarmupDefaults {

    /** Field players and goalkeepers do it together, so both tracks hold the same block. */
    private val SHARED_OPPOSITION =
        WarmupBlock("Oposição", "2x1+GR, depois 3x2+GR, com remates reais e recarga. Curto e intenso", 5, joined = true)

    private val YOUNG = listOf(
        WarmupBlock("Ativar a jogar", "Apanhada com bola ou jogo de lançar, uma bola por criança se possível", 3),
        WarmupBlock(
            "11+ Kids",
            "Corrida e paragem ao sinal, salto do patinador, equilíbrio com bola, prancha, saltos a um pé, " +
                "\"Homem-Aranha\", cair e rolar",
            10,
        ),
        WarmupBlock("Potenciar a brincar", "Sprints de reação às cores até 5 m, 4 a 6 esforços com pausa completa", 3),
        WarmupBlock("Bola e baliza", "Passe e condução em diagonal, ou 2x1 à baliza", 3, joined = true),
        WarmupBlock("Conversa e água", "Uma ou duas ideias, sem discursos", 1),
    )

    private val OLDER = listOf(
        WarmupBlock("Ativar", "Corrida com bola. 11+ parte 1: anca para dentro e para fora, à volta do colega", 4),
        WarmupBlock(
            "Ativar e mobilizar",
            "Mobilidade dinâmica. Prancha 2 x 20 s. Prancha lateral 20 s. Equilíbrio com passe 30 s. " +
                "Agachamento com gémeos x 10. Travagens",
            6,
        ),
        WarmupBlock("Técnica aberta", "Combinações de passe, rondo 4x1 ou 5x2, remate a partir de combinação", 7),
        SHARED_OPPOSITION,
        WarmupBlock("Potenciar", "3 a 4 acelerações de 10 m, 2 a 3 mudanças de direção", 2),
        WarmupBlock("Final", "Últimos remates e um lembrete de bola parada", 2),
    )

    private val GOALKEEPER = listOf(
        WarmupBlock("Ativar e mobilizar", "Corrida e apoios. Anca e adutores, ombros, pulsos e dedos", 5),
        WarmupBlock("Manuseamento", "Receções nas 4 alturas. Deslocamento em arco sem cruzar os pés", 5),
        WarmupBlock("Figuras", "Cruz, X com deslize, mergulho. Dos dois lados", 4),
        WarmupBlock("Pés e reposição", "Controlo orientado, passes curtos, lançamentos", 3),
        SHARED_OPPOSITION,
        WarmupBlock("Curta distância", "1x1 e 2 reposições em 4 segundos", 3),
    )

    fun of(band: AgeBand?): WarmupContent {
        val young = band != null && band <= AgeBand.U11
        return WarmupContent(field = if (young) YOUNG else OLDER, goalkeeper = GOALKEEPER)
    }
}
