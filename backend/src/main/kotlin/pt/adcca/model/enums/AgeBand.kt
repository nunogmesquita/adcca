package pt.adcca.model.enums

/** A futsal escalão, youngest first, named as the club's activities name them. */
enum class AgeBand(val level: String, val defaultNivel: Nivel?) {
    U7("Petizes", null),
    U9("Traquinas", null),
    U11("Benjamins", Nivel.BASICO),
    U13("Infantis", Nivel.ELEMENTAR),
    U15("Iniciados", Nivel.INTERMEDIARIO),
    U17("Juvenis", Nivel.ESPECIALIZACAO),
    U19("Juniores", Nivel.ESPECIALIZACAO),
    ;

    companion object {
        fun ofLevel(level: String): AgeBand? = entries.find { it.level.equals(level.trim(), ignoreCase = true) }
    }
}
