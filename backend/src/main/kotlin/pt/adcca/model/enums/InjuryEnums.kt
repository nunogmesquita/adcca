package pt.adcca.model.enums

enum class BodyPart { TORNOZELO, JOELHO, VIRILHA, COXA, GEMEO, PE, ANCA, COSTAS, OMBRO, BRACO, MAO, CABECA, OUTRA }

enum class InjuryKind { ENTORSE, MUSCULAR, CONTUSAO, FRATURA, TENDAO, CONCUSSAO, OUTRA }

enum class InjuryMechanism { CONTACT, NON_CONTACT, OVERUSE }

/** What the player was doing, in futsal's own terms. */
enum class InjuryAction { LANDING, CUTTING, COLLISION, BALL_IMPACT }

enum class InjuryContext { GAME, TRAINING, OTHER }

enum class DiagnosedBy { SELF, COACH, PHYSIO, DOCTOR }

/** What a limited player may not do, or may only do. */
enum class InjuryModification { NO_CONTACT, NO_JUMPS, NO_SHOTS, MINUTE_CAP, GOALKEEPER_ONLY }

enum class ClearanceRole { DOCTOR, PHYSIO, OTHER }

/** Equipment-free checks, each measured on the injured and the healthy side. */
enum class GateTest { SINGLE_HOP, TRIPLE_HOP, CALF_RAISES, SINGLE_LEG_SQUAT }

/** By days lost, as injury studies report it. */
enum class InjurySeverity { MINIMAL, MILD, MODERATE, SEVERE }
