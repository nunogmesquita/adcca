package pt.adcca.controller.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Positive
import jakarta.validation.constraints.Size
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import pt.adcca.error.Messages
import pt.adcca.model.enums.AbsenceReason
import pt.adcca.model.enums.AttendanceStatus
import pt.adcca.model.enums.BodyPart
import pt.adcca.model.enums.CourtShare
import pt.adcca.model.enums.InjuryKind
import pt.adcca.model.enums.PlayerPosition
import pt.adcca.model.RatingValue

/** What a team's training dossier is made of, so the page can say what is missing from each part. */
enum class DossierPart {
    BEHAVIOUR_1, BEHAVIOUR_2, OBJECTIVES, BLOCKS, WEEKS, SESSIONS, ATTENDANCE, CALL_UPS, GAME_EVALUATIONS, MATERIALS,
}

/** How much of one part is filled in; [total] 0 means nothing was due yet. */
data class DossierCheck(val part: DossierPart, val done: Int, val total: Int)

/** The files kept for the certification. The first two belong to a team, the others to the season. */
enum class CertificationFile { DOSSIER, INJURIES, WEEK_MAP, WEEK_MAP_DONE }

/** A file frozen on the day it was made (or, for the completed map, uploaded). */
data class CertificationFileResponse(
    val documentId: UUID,
    val fileName: String,
    val savedAt: Instant,
    val url: String,
)

data class CertificationTeamResponse(
    val id: UUID,
    val name: String,
    val level: String,
    val athletes: Int,
    val checks: List<DossierCheck>,
    val dossier: CertificationFileResponse?,
)

data class CertificationResponse(
    val season: String,
    val teams: List<CertificationTeamResponse>,
    /** Injuries of the season the register will list. */
    val injuries: Int,
    val injuryRegister: CertificationFileResponse?,
    val weekMap: CertificationFileResponse?,
    /** The map with the medical names written in; one older than the map no longer counts. */
    val completedWeekMap: CertificationFileResponse?,
    val weekMapFinished: Boolean,
    val map: List<WeekMapTeamResponse>,
)

data class WeekMapSlotResponse(
    val weekday: String,
    val startTime: String,
    val endTime: String,
    val minutes: Int,
    val courtShare: CourtShare?,
)

data class WeekMapTeamResponse(
    val teamId: UUID,
    val name: String,
    val level: String,
    val location: String,
    val athletes: Int,
    val slots: List<WeekMapSlotResponse>,
    /** Sub-15 to Sub-19 need one training a week on the whole court. */
    val needsFullCourt: Boolean,
)

/** A line of FPF's injury register (Anexo 34). */
data class InjuryRegisterRow(
    val startedOn: LocalDate,
    val athlete: String,
    val level: String,
    val kind: InjuryKind?,
    val bodyPart: BodyPart?,
    val description: String?,
    /** What the coach wrote about it: the app has no field for the treatment itself. */
    val notes: String?,
    val returnedOn: LocalDate?,
    val recordedBy: String?,
)

data class InjuryRegisterResponse(val season: String, val rows: List<InjuryRegisterRow>)

data class DossierPlayer(
    val athleteId: UUID,
    val name: String,
    val birthDate: LocalDate,
    val jerseyNumber: Int?,
    val position: PlayerPosition?,
    val height: Int?,
    val weight: Int?,
    val photoUrl: String?,
    val sessions: Int,
    val attended: Int,
    val percent: Int?,
    val evaluations: Map<Int, PlayerEvaluationDto>,
)

data class DossierSession(val eventId: UUID, val plan: PlanResponse)

data class DossierAttendance(
    val eventId: UUID,
    val athleteId: UUID,
    val status: AttendanceStatus,
    val absenceReason: AbsenceReason?,
)

data class DossierGame(
    val eventId: UUID,
    /** Who was called up, by name. */
    val called: List<String>,
    /** How the team did in each half: an indicator or princípio code against its answer. */
    val ratings: Map<Int, Map<String, RatingValue>>,
    /** What the coach wrote about it in the next week's plan. */
    val notes: String?,
)

data class DossierResponse(
    val teamId: UUID,
    val teamName: String,
    val sport: String,
    val level: String,
    val season: String,
    val coaches: List<String>,
    val withPerformance: Boolean,
    val competitions: List<String>,
    val players: List<DossierPlayer>,
    val plan: SeasonPlanResponse,
    val calendar: TeamCalendarResponse,
    /** The weeks and trainings of the period asked for only, as they are what makes a dossier long. */
    val weeks: List<WeekPlanResponse>,
    val sessions: List<DossierSession>,
    val attendance: List<DossierAttendance>,
    val games: List<DossierGame>,
)

data class CertificationUploadRequest(
    /** The team's, for a dossier; the others belong to [season]. */
    val teamId: UUID? = null,
    val season: String? = null,
    val file: CertificationFile,

    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    val fileName: String,

    @field:NotBlank(message = Messages.DOCUMENT_CONTENT_TYPE_REQUIRED)
    val contentType: String,

    @field:Positive(message = Messages.DOCUMENT_FILE_SIZE_POSITIVE)
    val fileSize: Long,
)
