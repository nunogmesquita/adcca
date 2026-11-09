package pt.adcca.model.enums

enum class BodyPart { TORNOZELO, JOELHO, VIRILHA, COXA, GEMEO, PE, ANCA, COSTAS, OMBRO, BRACO, MAO, CABECA, OUTRA }

enum class InjuryKind { ENTORSE, MUSCULAR, CONTUSAO, FRATURA, TENDAO, CONCUSSAO, OUTRA }

enum class InjuryMechanism { CONTACT, NON_CONTACT, OVERUSE }

/** What the player was doing, in futsal's terms and then volleyball's; the frontend offers each sport its own. */
enum class InjuryAction {
    LANDING, CUTTING, COLLISION, BALL_IMPACT,
    SPIKE_LANDING, BLOCK_LANDING, NET_CONTACT, BALL_TO_HAND, DIVE,
}

enum class InjuryContext { GAME, TRAINING, OTHER }

enum class DiagnosedBy { SELF, COACH, PHYSIO, DOCTOR }

/** What a limited player may not do, or may only do; the last two are volleyball's. */
enum class InjuryModification { NO_CONTACT, NO_JUMPS, NO_SHOTS, MINUTE_CAP, GOALKEEPER_ONLY, NO_BLOCK_SPIKE, NO_DIVING }

enum class ClearanceRole { DOCTOR, PHYSIO, OTHER }

/** Equipment-free checks, each measured on the injured and the healthy side. */
enum class GateTest { SINGLE_HOP, TRIPLE_HOP, CALF_RAISES, SINGLE_LEG_SQUAT }

/** By days lost, as injury studies report it. */
enum class InjurySeverity { MINIMAL, MILD, MODERATE, SEVERE }
