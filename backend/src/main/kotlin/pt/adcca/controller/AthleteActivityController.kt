package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.ActivityChangePreview
import pt.adcca.controller.dto.ActivityChoicesResponse
import pt.adcca.controller.dto.ActivityRemovalPreview
import pt.adcca.controller.dto.AddAthleteActivityRequest
import pt.adcca.controller.dto.AthleteActivitiesResponse
import pt.adcca.controller.dto.ChangeAthleteActivityRequest
import pt.adcca.controller.dto.RemoveAthleteActivityRequest
import pt.adcca.service.athleteactivities.AthleteActivitiesService
import pt.adcca.service.athleteactivities.AthleteActivityChangeService

/** The activities and teams of one athlete, which the club changes on the athlete's page. */
@RestController
@RequestMapping("/api/v1/admin/athletes/{athleteId}/activities")
@PreAuthorize("hasRole('ADMIN')")
class AthleteActivityController(
    private val activitiesService: AthleteActivitiesService,
    private val changeService: AthleteActivityChangeService,
) {

    @GetMapping
    fun list(@PathVariable athleteId: UUID): AthleteActivitiesResponse = activitiesService.list(athleteId)

    @GetMapping("/choices")
    fun choices(@PathVariable athleteId: UUID, @RequestParam season: String): ActivityChoicesResponse =
        activitiesService.choices(athleteId, season)

    /** What joining [activityId] does, or changing [enrollmentId] to it. */
    @GetMapping("/preview")
    fun preview(
        @PathVariable athleteId: UUID,
        @RequestParam activityId: UUID,
        @RequestParam(required = false) enrollmentId: UUID?,
    ): ActivityChangePreview = activitiesService.previewChange(athleteId, activityId, enrollmentId)

    @PostMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun add(@PathVariable athleteId: UUID, @Valid @RequestBody request: AddAthleteActivityRequest) =
        changeService.add(athleteId, request)

    @PutMapping("/{enrollmentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun change(
        @PathVariable athleteId: UUID,
        @PathVariable enrollmentId: UUID,
        @Valid @RequestBody request: ChangeAthleteActivityRequest,
    ) = changeService.change(athleteId, enrollmentId, request)

    @GetMapping("/{enrollmentId}/removal")
    fun removalPreview(@PathVariable athleteId: UUID, @PathVariable enrollmentId: UUID): ActivityRemovalPreview =
        activitiesService.previewRemoval(athleteId, enrollmentId)

    @PostMapping("/{enrollmentId}/removal")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun remove(
        @PathVariable athleteId: UUID,
        @PathVariable enrollmentId: UUID,
        @Valid @RequestBody request: RemoveAthleteActivityRequest,
    ) = changeService.remove(athleteId, enrollmentId, request.adjustments)
}
