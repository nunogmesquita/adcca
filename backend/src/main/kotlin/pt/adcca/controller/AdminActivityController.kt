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
import pt.adcca.controller.dto.ScheduleSlotResponse
import pt.adcca.controller.dto.UpdateActivityRequest
import pt.adcca.controller.dto.UpdateWhatsAppLinkRequest
import pt.adcca.controller.dto.WhatsAppLinkResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.LocationEntity
import pt.adcca.model.ProgramEntity
import pt.adcca.model.ScheduleSlot
import pt.adcca.model.SportEntity
import pt.adcca.model.enums.SchoolYear
import pt.adcca.model.enums.Weekday
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.LocationRepository
import pt.adcca.repository.ProgramRepository
import pt.adcca.repository.SportRepository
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
        val enrollmentCounts = activities.associate { activity ->
            val activeEnrollments = enrollmentRepository.findByActivityId(activity.id!!)
                .filter { it.status == pt.adcca.model.EnrollmentStatus.ACTIVE }
            val total = activeEnrollments.size
            val suspended = activeEnrollments.count { enrollment ->
                feeSuspensionService.isEnrollmentSuspended(enrollment.id!!) ||
                    feeSuspensionService.isAthleteSuspended(enrollment.athlete.id!!) ||
                    feeSuspensionService.isParentSuspended(enrollment.athlete.parent.id!!)
            }
            activity.id!! to Pair(total, suspended)
        }
        return activities.map {
            val (total, suspended) = enrollmentCounts[it.id] ?: Pair(0, 0)
            it.toAdminResponse(enrolledAthleteCount = total, suspendedAthleteCount = suspended)
        }
    }

    @GetMapping("/activities/{id}")
    @Transactional(readOnly = true)
    fun getActivity(@PathVariable id: UUID): ActivityResponse {
        coachScopeService.currentScope()?.requireActivity(id)
        val activity = activityService.getActivityById(id)
        val activeEnrollments = enrollmentRepository.findByActivityId(id)
            .filter { it.status == pt.adcca.model.EnrollmentStatus.ACTIVE }
        val count = activeEnrollments.size
        val suspended = activeEnrollments.count { enrollment ->
            feeSuspensionService.isEnrollmentSuspended(enrollment.id!!) ||
                feeSuspensionService.isAthleteSuspended(enrollment.athlete.id!!) ||
                feeSuspensionService.isParentSuspended(enrollment.athlete.parent.id!!)
        }
        return activity.toAdminResponse(enrolledAthleteCount = count, suspendedAthleteCount = suspended)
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
                maxAthletes = request.maxAthletes,
                waitlistEnabled = request.waitlistEnabled,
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
                maxAthletes = request.maxAthletes,
                waitlistEnabled = request.waitlistEnabled,
            ),
        )
        val activeEnrollments = enrollmentRepository.findByActivityId(id)
        val count = activeEnrollments.count { it.status == pt.adcca.model.EnrollmentStatus.ACTIVE }
        val waitlistCount = activeEnrollments.count { it.status == pt.adcca.model.EnrollmentStatus.WAITLISTED }
        return activity.toAdminResponse(enrolledAthleteCount = count, waitlistedAthleteCount = waitlistCount)
    }

    @DeleteMapping("/activities/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    fun deleteActivity(
        @PathVariable id: UUID,
        @RequestParam(defaultValue = "false") force: Boolean,
    ): DeleteActivityResponse {
        if (force) {
            activityService.forceDeleteActivity(id)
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
            is DeleteActivityResult.HasEnrollments -> DeleteActivityResponse(
                deleted = false,
                enrollmentCount = result.count,
                message = Messages.DELETE_ACTIVITY_CONFIRMATION.format(result.count),
            )
        }
    }

    @GetMapping("/activities/whatsapp-links")
    @Transactional(readOnly = true)
    fun getWhatsAppLinks(
        @RequestParam(required = false) season: String?,
    ): List<WhatsAppLinkResponse> {
        val targetSeason = season ?: seasonService.getActiveSeason().name
        return activityService.getActivitiesBySeason(targetSeason).map {
            WhatsAppLinkResponse(
                activityId = it.id.toString(),
                sport = it.sport,
                level = it.level,
                season = it.season,
                whatsappGroupLink = it.whatsappGroupLink,
            )
        }
    }

    @PutMapping("/activities/{id}/whatsapp-link")
    @PreAuthorize("hasRole('ADMIN')")
    fun updateWhatsAppLink(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateWhatsAppLinkRequest,
    ): WhatsAppLinkResponse {
        val activity = activityService.getActivityById(id)
        activity.whatsappGroupLink = request.whatsappGroupLink?.trim()?.ifBlank { null }
        activityRepository.save(activity)
        return WhatsAppLinkResponse(
            activityId = activity.id.toString(),
            sport = activity.sport,
            level = activity.level,
            season = activity.season,
            whatsappGroupLink = activity.whatsappGroupLink,
        )
    }

    @GetMapping("/activities/{id}/athletes")
    @Transactional(readOnly = true)
    fun getActivityAthletes(@PathVariable id: UUID): List<ActivityEnrolledAthleteResponse> {
        coachScopeService.currentScope()?.requireActivity(id)
        // Include both confirmed (ACTIVE) and WAITLISTED so the admin sees the full picture.
        // Confirmed first, then waitlisted in FIFO (createdAt) order.
        val enrollments = enrollmentRepository.findByActivityId(id)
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

        return enrollments.map { enrollment ->
            val athlete = enrollment.athlete
            val suspended = feeSuspensionService.isEnrollmentSuspended(enrollment.id!!) ||
                feeSuspensionService.isAthleteSuspended(athlete.id!!) ||
                feeSuspensionService.isParentSuspended(athlete.parent.id!!)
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
            )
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

    @DeleteMapping("/sports/{name}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    fun deleteSport(@PathVariable name: String) {
        if (!sportRepository.existsById(name)) throw NotFoundException(Messages.SPORT_NOT_FOUND.format(name))
        activityService.deleteActivitiesBySport(name)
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

private fun Activity.toAdminResponse(
    enrolledAthleteCount: Int = 0,
    suspendedAthleteCount: Int = 0,
    waitlistedAthleteCount: Int = 0,
) = ActivityResponse(
    id = id.toString(),
    sport = sport,
    level = level,
    season = season,
    schedule = schedule.sortedWith(compareBy({ it.weekday.ordinal }, { it.startTime })).map {
        ScheduleSlotResponse(
            weekday = it.weekday.name,
            startTime = it.startTime,
            endTime = it.endTime,
        )
    },
    coach = coach?.name,
    price = price.toDouble(),
    location = location,
    program = program,
    birthYears = birthYears,
    schoolYears = schoolYears.mapNotNull { yearStr ->
        runCatching { SchoolYear.valueOf(yearStr) }.getOrNull()
    }.map { it.name },
    startDate = startDate?.toString(),
    note = note,
    insuranceFee = insuranceFee?.toDouble(),
    annualEnrollmentFee = annualEnrollmentFee?.toDouble(),
    whatsappGroupLink = whatsappGroupLink,
    enrolledAthleteCount = enrolledAthleteCount,
    suspendedAthleteCount = suspendedAthleteCount,
    maxAthletes = maxAthletes,
    waitlistEnabled = waitlistEnabled,
    waitlistedAthleteCount = waitlistedAthleteCount,
)

private fun Map<String, String>.requireName() =
    this["name"]?.trim() ?: throw BadRequestException(Messages.NAME_REQUIRED)
