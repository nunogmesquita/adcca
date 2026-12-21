package pt.adcca.model.enums

/** Where a game's result came from: the live record, or typed by hand (which the live record never overwrites). */
enum class ResultSource { LIVE, TYPED }

/** How far a game's live record has got. */
enum class LiveState { NONE, IN_PROGRESS, FINISHED }
