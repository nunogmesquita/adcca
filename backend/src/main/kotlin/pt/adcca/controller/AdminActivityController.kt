package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.ActivityEnrolledAthleteResponse
import pt.adcca.controller.dto.ActivityResponse
import pt.adcca.controller.dto.CreateActivityRequest
import pt.adcca.controller.dto.DeleteActivityResponse
import pt.adcca.controller.dto.DeletionImpactResponse
import pt.adcca.controller.dto.UpdateActivityRequest
import pt.adcca.controller.dto.toAdminResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Enrollment
import pt.adcca.model.LocationEntity
import pt.adcca.model.ProgramEntity
import pt.adcca.model.ScheduleSlot
import pt.adcca.model.SportEntity
import pt.adcca.model.enums.Weekday
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.LocationRepository
import pt.adcca.repository.ProgramRepository
import pt.adcca.repository.SportRepository
import pt.adcca.service.ActiveSuspensions
import pt.adcca.service.ActivityEnrollmentCounts
import pt.adcca.service.ActivityService
import pt.adcca.service.CoachScopeService
import pt.adcca.service.DeleteActivityResult
import pt.adcca.service.FeeSuspensionService
import pt.adcca.service.SeasonService

@RestController
@RequestMapping("/api/v1/admin")
class AdminActivityController(
    private val coachScopeService: CoachScopeService,
    private val activityService: ActivityService,
    private val deletionImpactService: pt.adcca.service.ActivityDeletionImpactService,
    private val seasonService: SeasonService,
    private val enrollmentRepository: EnrollmentRepository,
    private val feeSuspensionService: FeeSuspensionService,
    private val activityRepository: ActivityRepository,
    private val sportRepository: SportRepository,
    private val locationRepository: LocationRepository,
    private val programRepository: ProgramRepository,
) {

    // --- Activities ---

    @GetMapping("/activities")
    @Transactional(readOnly = true)
    fun listActivities(
        @RequestParam(required = false) season: String?,
    ): List<ActivityResponse> {
        val targetSeason = season ?: seasonService.getActiveSeason().name
        val scope = coachScopeService.currentScope()
        val activities = activityService.getActivitiesBySeason(targetSeason)
            .filter { scope == null || it.id!! in scope.activityIds }
        val counts = activityService.enrollmentCounts(activities.map { it.id!! })
        return activities.map { it.toAdminResponse(counts[it.id]) }.map { if (scope == null) it else it.forCoach() }
    }

    @GetMapping("/activities/{id}")
    @Transactional(readOnly = true)
    fun getActivity(@PathVariable id: UUID): ActivityResponse {
        val scope = coachScopeService.currentScope()
        scope?.requireActivity(id)
        val activity = activityService.getActivityById(id)
        val response = activity.toAdminResponse(activityService.enrollmentCounts(listOf(id))[id])
        return if (scope == null) response else response.forCoach()
    }

    @PostMapping("/activities")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    fun createActivity(@Valid @RequestBody request: CreateActivityRequest): ActivityResponse {
        val activity = activityService.createActivity(
            season = request.season,
            sport = request.sport,
            level = request.level,
            schedule = request.schedule.map {
                ScheduleSlot(
                    weekday = Weekday.valueOf(it.weekday),
                    startTime = it.startTime,
                    endTime = it.endTime,
                    courtShare = it.courtShare,
                )
            },
            coachId = request.coachId?.let { UUID.fromString(it) },
            price = request.price,
            location = request.location,
            program = request.program,
            birthYears = request.birthYears,
            schoolYears = request.schoolYears,
            startDate = request.startDate,
            note = request.note?.trim()?.ifBlank { null },
            insuranceFee = request.insuranceFee,
            annualEnrollmentFee = request.annualEnrollmentFee,
            extras = pt.adcca.service.ActivityExtras(
                whatsappGroupLink = request.whatsappGroupLink?.trim()?.ifBlank { null },
                googleCalendarLink = request.googleCalendarLink?.trim()?.ifBlank { null },
                maxAthletes = request.maxAthletes,
                waitlistEnabled = request.waitlistEnabled,
                kitName = request.kitName,
            ),
        )
        return activity.toAdminResponse(enrolledAthleteCount = 0)
    }

    @PutMapping("/activities/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    fun updateActivity(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateActivityRequest,
    ): ActivityResponse {
        val activity = activityService.updateActivity(
            id = id,
            level = request.level,
            schedule = request.schedule.map {
                ScheduleSlot(
                    weekday = Weekday.valueOf(it.weekday),
                    startTime = it.startTime,
                    endTime = it.endTime,
                    courtShare = it.courtShare,
                )
            },
            coachId = request.coachId?.let { UUID.fromString(it) },
            price = request.price,
            location = request.location,
            program = request.program,
            birthYears = request.birthYears,
            schoolYears = request.schoolYears,
            startDate = request.startDate,
            note = request.note?.trim()?.ifBlank { null },
            insuranceFee = request.insuranceFee,
            annualEnrollmentFee = request.annualEnrollmentFee,
            extras = pt.adcca.service.ActivityExtras(
                whatsappGroupLink = request.whatsappGroupLink?.trim()?.ifBlank { null },
                googleCalendarLink = request.googleCalendarLink?.trim()?.ifBlank { null },
                maxAthletes = request.maxAthletes,
                waitlistEnabled = request.waitlistEnabled,
                kitName = request.kitName,
            ),
        )
        val activeEnrollments = enrollmentRepository.findByActivityId(id)
        val count = activeEnrollments.count { it.status == pt.adcca.model.EnrollmentStatus.ACTIVE }
        val waitlistCount = activeEnrollments.count { it.status == pt.adcca.model.EnrollmentStatus.WAITLISTED }
        return activity.toAdminResponse(enrolledAthleteCount = count, waitlistedAthleteCount = waitlistCount)
    }

    /** What deleting the activity would also remove, and the name to type when that is history. */
    @GetMapping("/activities/{id}/deletion-impact")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    fun activityDeletionImpact(@PathVariable id: UUID): DeletionImpactResponse {
        val activity = activityRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.ACTIVITY_NOT_FOUND.format(id)) }
        val name = pt.adcca.service.ActivityDeletionImpactService.confirmationName(activity)
        return DeletionImpactResponse.of(name, deletionImpactService.of(listOf(id)))
    }

    @DeleteMapping("/activities/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    fun deleteActivity(
        @PathVariable id: UUID,
        @RequestParam(defaultValue = "false") force: Boolean,
        @RequestParam(required = false) confirm: String?,
    ): DeleteActivityResponse {
        if (force) {
            activityService.forceDeleteActivity(id, confirm)
            return DeleteActivityResponse(
                deleted = true,
                enrollmentCount = 0,
                message = Messages.DELETED_ACTIVITY,
            )
        }

        return when (val result = activityService.deleteActivity(id)) {
            is DeleteActivityResult.Deleted -> DeleteActivityResponse(
                deleted = true,
                enrollmentCount = 0,
                message = Messages.DELETED_ACTIVITY,
            )
            is DeleteActivityResult.HasHistory -> DeleteActivityResponse(
                deleted = false,
                enrollmentCount = result.impact.enrollments,
                message = Messages.DELETE_ACTIVITY_HAS_HISTORY,
            )
        }
    }

    @GetMapping("/activities/{id}/athletes")
    @Transactional(readOnly = true)
    fun getActivityAthletes(@PathVariable id: UUID): List<ActivityEnrolledAthleteResponse> {
        val scope = coachScopeService.currentScope()
        scope?.requireActivity(id)
        // Include both confirmed (ACTIVE) and WAITLISTED so the admin sees the full picture.
        // Confirmed first, then waitlisted in FIFO (createdAt) order.
        val enrollments = enrollmentRepository.findByActivityId(id)
            .filter { scope == null || it.athlete.id!! in scope.athleteIds }
            .filter {
                it.status == pt.adcca.model.EnrollmentStatus.ACTIVE ||
                    it.status == pt.adcca.model.EnrollmentStatus.WAITLISTED
            }
            .sortedWith(
                compareBy(
                    { if (it.status == pt.adcca.model.EnrollmentStatus.ACTIVE) 0 else 1 },
                    { it.createdAt },
                ),
            )

        val suspensions = feeSuspensionService.activeOn()
        return enrollments.map { enrollment ->
            val athlete = enrollment.athlete
            val suspended = enrollment.isCoveredBy(suspensions)
            ActivityEnrolledAthleteResponse(
                athleteId = athlete.id.toString(),
                athleteName = athlete.name,
                birthDate = athlete.birthDate.toString(),
                gender = athlete.gender.name,
                schoolYear = athlete.schoolYear,
                parentName = athlete.parent.name,
                parentEmail = athlete.parent.email,
                enrollmentId = enrollment.id.toString(),
                enrollmentStatus = enrollment.status.name,
                suspended = suspended,
            ).let { if (scope == null) it else it.forCoach() }
        }
    }

    // --- Sports ---

    @GetMapping("/sports")
    fun listSports(): List<SportEntity> {
        return sportRepository.findAll()
    }

    @PostMapping("/sports")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    fun createSport(@RequestBody body: Map<String, String>): SportEntity {
        val name = body.requireName()
        if (sportRepository.existsById(name)) throw BadRequestException(Messages.SPORT_ALREADY_EXISTS.format(name))
        return sportRepository.save(SportEntity(sport = name))
    }

    /** What deleting the sport would remove across every season. */
    @GetMapping("/sports/{name}/deletion-impact")
    @PreAuthorize("hasRole('ADMIN')")
    fun sportDeletionImpact(@PathVariable name: String): DeletionImpactResponse {
        if (!sportRepository.existsById(name)) throw NotFoundException(Messages.SPORT_NOT_FOUND.format(name))
        return DeletionImpactResponse.of(name, deletionImpactService.ofSport(name))
    }

    @DeleteMapping("/sports/{name}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    fun deleteSport(@PathVariable name: String, @RequestParam(required = false) confirm: String?) {
        if (!sportRepository.existsById(name)) throw NotFoundException(Messages.SPORT_NOT_FOUND.format(name))
        activityService.deleteActivitiesBySport(name, confirm)
        sportRepository.deleteById(name)
    }

    @GetMapping("/sports/{name}/levels")
    fun listLevelsBySport(@PathVariable name: String): List<Map<String, String>> {
        return activityRepository.findDistinctLevelsBySport(name).map { mapOf("level" to it) }
    }

    // --- Locations ---

    @GetMapping("/locations")
    fun listLocations(): List<LocationEntity> {
        return locationRepository.findAll()
    }

    @PostMapping("/locations")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    fun createLocation(@RequestBody body: Map<String, String>): LocationEntity {
        val name = body.requireName()
        if (locationRepository.existsById(name)) {
            throw BadRequestException(Messages.LOCATION_ALREADY_EXISTS.format(name))
        }
        return locationRepository.save(LocationEntity(location = name))
    }

    @DeleteMapping("/locations/{name}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    fun deleteLocation(@PathVariable name: String) {
        if (!locationRepository.existsById(name)) throw NotFoundException(Messages.LOCATION_NOT_FOUND.format(name))
        locationRepository.deleteById(name)
    }

    // --- Programs ---

    @GetMapping("/programs")
    fun listPrograms(): List<ProgramEntity> {
        return programRepository.findAll()
    }

    @PostMapping("/programs")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    fun createProgram(@RequestBody body: Map<String, String>): ProgramEntity {
        val name = body.requireName()
        if (programRepository.existsById(name)) throw BadRequestException(Messages.PROGRAM_ALREADY_EXISTS.format(name))
        return programRepository.save(ProgramEntity(program = name))
    }

    @DeleteMapping("/programs/{name}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    fun deleteProgram(@PathVariable name: String) {
        if (!programRepository.existsById(name)) throw NotFoundException(Messages.PROGRAM_NOT_FOUND.format(name))
        programRepository.deleteById(name)
    }
}

private fun Activity.toAdminResponse(counts: ActivityEnrollmentCounts?) =
    toAdminResponse(enrolledAthleteCount = counts?.enrolled ?: 0, suspendedAthleteCount = counts?.suspended ?: 0)

private fun Enrollment.isCoveredBy(suspensions: ActiveSuspensions) =
    suspensions.coversEnrollment(id!!, athlete.id!!, athlete.parent.id!!)

private fun Map<String, String>.requireName() =
    this["name"]?.trim() ?: throw BadRequestException(Messages.NAME_REQUIRED)
