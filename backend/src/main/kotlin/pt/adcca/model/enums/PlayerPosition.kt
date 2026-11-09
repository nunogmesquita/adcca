package pt.adcca.model.enums

/** A player's position on a team, in the terms of the team's sport. */
enum class PlayerPosition(val sport: String) {
    GR("Futsal"),
    FIXO("Futsal"),
    ALA("Futsal"),
    UNIVERSAL("Futsal"),
    PIVOT("Futsal"),
    DISTRIBUIDOR("Voleibol"),
    OPOSTO("Voleibol"),
    CENTRAL("Voleibol"),
    ZONA4("Voleibol"),
    LIBERO("Voleibol"),
    ;

    companion object {
        fun of(sport: String): List<PlayerPosition> = entries.filter { it.sport == sport }
    }
}
