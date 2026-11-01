package pt.adcca.model.enums

/** What a calendar event is. A training session is a UT (unidade de treino). */
enum class TeamEventType {
    TRAINING,
    GAME,
    GAME_ANALYSIS,
    MEETING_ATHLETES,
    MEETING_PARENTS,
    PHYSICAL_TEST,
    TOURNAMENT,
    RECOVERY,
    OTHER,
}
