package pt.adcca.controller

import jakarta.validation.Valid
import org.springframework.http.HttpStatus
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
import pt.adcca.controller.dto.AthleteDetailResponse
import pt.adcca.controller.dto.AthleteListResponse
import pt.adcca.controller.dto.AthletePaymentOverviewResponse
import pt.adcca.controller.dto.CoachResponse
import pt.adcca.controller.dto.CreateActivityRequest
import pt.adcca.controller.dto.CreateAdminEnrollmentRequest
import pt.adcca.controller.dto.CreateCoachRequest
import pt.adcca.controller.dto.CreateParentRequest
import pt.adcca.controller.dto.CreateSeasonRequest
import pt.adcca.controller.dto.DeleteActivityResponse
import pt.adcca.controller.dto.DeleteEnrollmentResponse
import pt.adcca.controller.dto.EnrollmentSubmissionAdminResponse
import pt.adcca.controller.dto.InviteAdminRequest
import pt.adcca.controller.dto.ParentDetailResponse
import pt.adcca.controller.dto.ParentListResponse
import pt.adcca.controller.dto.ParentSearchResponse
import pt.adcca.controller.dto.SeasonResponse
import pt.adcca.controller.dto.SetFeeOverrideRequest
import pt.adcca.controller.dto.SettingsResponse
import pt.adcca.controller.dto.UpdateActivityRequest
import pt.adcca.controller.dto.UpdateAdminEnrollmentRequest
import pt.adcca.controller.dto.UpdateAthleteRequest
import pt.adcca.controller.dto.UpdateCoachRequest
import pt.adcca.controller.dto.UpdateParentRequest
import pt.adcca.controller.dto.UpdateSettingsRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Coach
import pt.adcca.model.LocationEntity
import pt.adcca.model.ProgramEntity
import pt.adcca.model.ScheduleSlot
import pt.adcca.model.SportEntity
import pt.adcca.model.enums.SchoolYear
import pt.adcca.model.enums.Weekday
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AssociationSettingsRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.LocationRepository
import pt.adcca.repository.ProgramRepository
import pt.adcca.repository.SportRepository
import pt.adcca.service.ActivityService
import pt.adcca.service.AdminEnrollmentService
import pt.adcca.service.AthleteService
import pt.adcca.service.CoachService
import pt.adcca.service.CognitoService
import pt.adcca.service.DeleteActivityResult
import pt.adcca.service.FeeCalculationService
import pt.adcca.service.FeeSuspensionService
import pt.adcca.service.ParentService
import pt.adcca.service.SeasonService
import java.util.UUID
import pt.adcca.controller.dto.ActivityEnrolledAthleteResponse
import pt.adcca.controller.dto.UpdateWhatsAppLinkRequest
import pt.adcca.controller.dto.WhatsAppLinkResponse

@RestController
@RequestMapping("/api/v1/admin")
@Suppress("TooManyFunctions")
class AdminController(
    private val activityService: ActivityService,
    private val adminEnrollmentService: AdminEnrollmentService,
    private val athleteService: AthleteService,
    private val coachService: CoachService,
    private val cognitoService: CognitoService,
    private val parentService: ParentService,
    private val feeCalculationService: FeeCalculationService,
    private val feeSuspensionService: FeeSuspensionService,
    private val seasonService: SeasonService,
    private val coachRepository: CoachRepository,
    private val sportRepository: SportRepository,
    private val locationRepository: LocationRepository,
    private val programRepository: ProgramRepository,
    private val settingsRepository: AssociationSettingsRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val activityRepository: ActivityRepository,
) {

    // --- Settings ---

    @GetMapping("/settings")
    fun getSettings(): SettingsResponse {
        val s = settingsRepository.findById(
            1L,
        ).orElseGet { settingsRepository.save(AssociationSettings()) }
        return s.toResponse()
    }

    @PutMapping("/settings")
    fun updateSettings(@Valid @RequestBody request: UpdateSettingsRequest): SettingsResponse {
        val s = settingsRepository.findById(
            1L,
        ).orElseGet { settingsRepository.save(AssociationSettings()) }
        s.siblingDiscount = request.siblingDiscount
        s.multiActivityDiscount = request.multiActivityDiscount
        s.coachChildDiscount = request.coachChildDiscount
        s.siblingMultiActivityCumulative = request.siblingMultiActivityCumulative
        s.siblingCoachChildCumulative = request.siblingCoachChildCumulative
        s.multiActivityCoachChildCumulative = request.multiActivityCoachChildCumulative
        s.paymentDayOfMonth = request.paymentDayOfMonth
        s.birthdayEmailEnabled = request.birthdayEmailEnabled
        return settingsRepository.save(s).toResponse()
    }

    @PostMapping("/settings/admins")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun inviteAdmin(@Valid @RequestBody request: InviteAdminRequest) {
        cognitoService.inviteAdminAccount(request.email)
    }

    // --- Seasons ---

    @GetMapping("/seasons")
    fun listSeasons(): List<SeasonResponse> {
        return seasonService.getAllSeasons().map {
            SeasonResponse(
                id = it.id.toString(),
                name = it.name,
                isActive = it.isActive,
            )
        }
    }

    @PostMapping("/seasons")
    @ResponseStatus(HttpStatus.CREATED)
    fun createSeason(@Valid @RequestBody request: CreateSeasonRequest): SeasonResponse {
        val activityIds = request.activityIdsToCopy?.map { UUID.fromString(it) }
        val season = seasonService.createSeason(
            name = request.name,
            copyFromSeason = request.copyFromSeason,
            activityIdsToCopy = activityIds,
        )
        return SeasonResponse(
            id = season.id.toString(),
            name = season.name,
            isActive = season.isActive,
        )
    }

    @PutMapping("/seasons/{id}/activate")
    fun activateSeason(@PathVariable id: UUID): SeasonResponse {
        val season = seasonService.activateSeason(id)
        return SeasonResponse(
            id = season.id.toString(),
            name = season.name,
            isActive = season.isActive,
        )
    }

    @DeleteMapping("/seasons/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun deleteSeason(@PathVariable id: UUID) {
        seasonService.deleteSeason(id)
    }

    // --- Activities ---

    @GetMapping("/activities")
    @Transactional(readOnly = true)
    fun listActivities(
        @RequestParam(required = false) season: String?,
    ): List<ActivityResponse> {
        val targetSeason = season ?: seasonService.getActiveSeason().name
        val activities = activityService.getActivitiesBySeason(targetSeason)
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
            whatsappGroupLink = request.whatsappGroupLink?.trim()?.ifBlank { null },
        )
        return activity.toAdminResponse(enrolledAthleteCount = 0)
    }

    @PutMapping("/activities/{id}")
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
            whatsappGroupLink = request.whatsappGroupLink?.trim()?.ifBlank { null },
        )
        val count = enrollmentRepository.findByActivityId(id)
            .count { it.status == pt.adcca.model.EnrollmentStatus.ACTIVE }
        return activity.toAdminResponse(enrolledAthleteCount = count)
    }

    @DeleteMapping("/activities/{id}")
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
        val enrollments = enrollmentRepository.findByActivityId(id)
            .filter { it.status == pt.adcca.model.EnrollmentStatus.ACTIVE }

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
    fun createSport(@RequestBody body: Map<String, String>): SportEntity {
        val name = body.requireName()
        if (sportRepository.existsById(name)) throw BadRequestException(Messages.SPORT_ALREADY_EXISTS.format(name))
        return sportRepository.save(SportEntity(sport = name))
    }

    @DeleteMapping("/sports/{name}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun deleteSport(@PathVariable name: String) {
        if (!sportRepository.existsById(name)) throw NotFoundException(Messages.SPORT_NOT_FOUND.format(name))
        // Cascade: delete all activities (and their enrollments/teams) for this sport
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
    fun createLocation(@RequestBody body: Map<String, String>): LocationEntity {
        val name = body.requireName()
        if (locationRepository.existsById(
                name,
            )
        ) {
            throw BadRequestException(Messages.LOCATION_ALREADY_EXISTS.format(name))
        }
        return locationRepository.save(LocationEntity(location = name))
    }

    @DeleteMapping("/locations/{name}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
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
    fun createProgram(@RequestBody body: Map<String, String>): ProgramEntity {
        val name = body.requireName()
        if (programRepository.existsById(name)) throw BadRequestException(Messages.PROGRAM_ALREADY_EXISTS.format(name))
        return programRepository.save(ProgramEntity(program = name))
    }

    @DeleteMapping("/programs/{name}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun deleteProgram(@PathVariable name: String) {
        if (!programRepository.existsById(name)) throw NotFoundException(Messages.PROGRAM_NOT_FOUND.format(name))
        programRepository.deleteById(name)
    }

    // --- Coaches ---

    @GetMapping("/coaches")
    fun listCoaches(): List<CoachResponse> {
        return coachRepository.findAll().map { it.toResponse() }
    }

    @GetMapping("/coaches/{id}")
    fun getCoach(@PathVariable id: UUID): CoachResponse = coachService.getCoachById(id)

    @PostMapping("/coaches")
    @ResponseStatus(HttpStatus.CREATED)
    fun createCoach(@Valid @RequestBody request: CreateCoachRequest): CoachResponse {
        val coach = coachRepository.save(
            Coach(
                name = request.name.trim(),
                birthDate = request.birthDate,
                sports = request.sports ?: emptyList(),
                phone = request.phone?.ifBlank { null },
                email = request.email?.ifBlank { null },
                nif = request.nif?.ifBlank { null },
                cc = request.cc?.ifBlank { null },
                monthlyPayment = request.monthlyPayment,
            ),
        )
        return coach.toResponse()
    }

    @PutMapping("/coaches/{id}")
    fun updateCoach(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateCoachRequest,
    ): CoachResponse = coachService.updateCoach(id, request)

    @DeleteMapping("/coaches/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun deleteCoach(@PathVariable id: UUID) = coachService.deleteCoach(id)

    // --- Athletes ---

    @GetMapping("/athletes")
    fun listAthletes(): List<AthleteListResponse> {
        return athleteService.getAthletes()
    }

    @PostMapping("/athletes")
    @ResponseStatus(HttpStatus.CREATED)
    fun createAthlete(@Valid @RequestBody request: UpdateAthleteRequest): AthleteDetailResponse {
        return athleteService.createAthlete(request)
    }

    @GetMapping("/athletes/{id}")
    fun getAthlete(@PathVariable id: UUID): AthleteDetailResponse {
        return athleteService.getAthleteById(id)
    }

    @PutMapping("/athletes/{id}")
    fun updateAthlete(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateAthleteRequest,
    ): AthleteDetailResponse {
        return athleteService.updateAthlete(
            id = id,
            request = request,
        )
    }

    @DeleteMapping("/athletes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun deleteAthlete(@PathVariable id: UUID) = athleteService.deleteAthlete(id)

    @PutMapping("/athletes/{id}/siblings/{siblingId}")
    fun linkSibling(
        @PathVariable id: UUID,
        @PathVariable siblingId: UUID,
    ): AthleteDetailResponse = athleteService.linkSibling(id, siblingId)

    @DeleteMapping("/athletes/{id}/siblings/{siblingId}")
    fun unlinkSibling(
        @PathVariable id: UUID,
        @PathVariable siblingId: UUID,
    ): AthleteDetailResponse = athleteService.unlinkSibling(id, siblingId)

    // --- Parents (Encarregados de Educação) ---

    @GetMapping("/parents")
    fun listParents(
        @RequestParam(required = false, defaultValue = "false") includeDeleted: Boolean,
    ): List<ParentListResponse> {
        return parentService.getParents(includeDeleted)
    }

    @GetMapping("/parents/search")
    fun searchParents(
        @RequestParam query: String,
        @RequestParam(required = false, defaultValue = "false") includeDeleted: Boolean,
    ): List<ParentSearchResponse> {
        return parentService.searchParents(query, includeDeleted)
    }

    @GetMapping("/parents/{id}")
    fun getParent(
        @PathVariable id: UUID,
        @RequestParam(required = false, defaultValue = "false") includeDeleted: Boolean,
    ): ParentDetailResponse {
        return parentService.getParentById(id, includeDeleted)
    }

    @PostMapping("/parents")
    @ResponseStatus(HttpStatus.CREATED)
    fun createParent(@Valid @RequestBody request: CreateParentRequest): ParentDetailResponse {
        return parentService.createParent(request)
    }

    @PutMapping("/parents/{id}")
    fun updateParent(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateParentRequest,
    ): ParentDetailResponse {
        return parentService.updateParent(id, request)
    }

    @DeleteMapping("/parents/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun deleteParent(@PathVariable id: UUID) {
        parentService.softDeleteParent(id)
    }

    @PutMapping("/parents/{id}/restore")
    fun restoreParent(@PathVariable id: UUID): ParentDetailResponse {
        return parentService.restoreParent(id)
    }

    // --- Athlete Payments ---

    @GetMapping("/athletes/{id}/payments")
    fun getAthletePayments(@PathVariable id: UUID): AthletePaymentOverviewResponse {
        return feeCalculationService.getAthletePayments(id)
    }

    // --- Fee Overrides ---

    @PutMapping("/athletes/{id}/fee-override")
    fun setAthleteFeeOverride(
        @PathVariable id: UUID,
        @Valid @RequestBody request: SetFeeOverrideRequest,
    ): AthletePaymentOverviewResponse {
        feeCalculationService.setAthleteFeeOverride(
            athleteId = id,
            amount = request.amount,
            note = request.note,
        )
        return feeCalculationService.getAthletePayments(id)
    }

    @DeleteMapping("/athletes/{id}/fee-override")
    fun clearAthleteFeeOverride(@PathVariable id: UUID): AthletePaymentOverviewResponse {
        feeCalculationService.clearAthleteFeeOverride(athleteId = id)
        return feeCalculationService.getAthletePayments(id)
    }

    @PutMapping("/enrollments/{id}/fee-override")
    fun setEnrollmentFeeOverride(
        @PathVariable id: UUID,
        @Valid @RequestBody request: SetFeeOverrideRequest,
    ): AthletePaymentOverviewResponse {
        val athleteId = feeCalculationService.setEnrollmentFeeOverride(
            enrollmentId = id,
            amount = request.amount,
            note = request.note,
        )
        return feeCalculationService.getAthletePayments(athleteId)
    }

    @DeleteMapping("/enrollments/{id}/fee-override")
    fun clearEnrollmentFeeOverride(@PathVariable id: UUID): AthletePaymentOverviewResponse {
        val athleteId = feeCalculationService.clearEnrollmentFeeOverride(enrollmentId = id)
        return feeCalculationService.getAthletePayments(athleteId)
    }

    // --- Enrollments ---

    @GetMapping("/enrollments")
    fun listEnrollments(
        @RequestParam(required = false) season: String?,
    ): List<EnrollmentSubmissionAdminResponse> {
        val targetSeason = season ?: seasonService.getActiveSeason().name
        return adminEnrollmentService.getEnrollmentsBySeason(targetSeason)
    }

    @PostMapping("/enrollments")
    @ResponseStatus(HttpStatus.CREATED)
    fun createEnrollment(
        @RequestParam(required = false) season: String?,
        @Valid @RequestBody request: CreateAdminEnrollmentRequest,
    ): EnrollmentSubmissionAdminResponse {
        val targetSeason = season ?: seasonService.getActiveSeason().name
        return adminEnrollmentService.createAdminEnrollment(
            season = targetSeason,
            request = request,
        )
    }

    @PutMapping("/enrollments/{id}")
    fun updateEnrollment(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateAdminEnrollmentRequest,
    ): EnrollmentSubmissionAdminResponse {
        return adminEnrollmentService.updateAdminEnrollment(
            submissionId = id,
            request = request,
        )
    }

    @PutMapping("/enrollments/{id}/cancel")
    fun cancelEnrollment(@PathVariable id: UUID) {
        adminEnrollmentService.cancelEnrollment(id)
    }

    @DeleteMapping("/enrollments/{id}")
    fun deleteEnrollment(@PathVariable id: UUID): DeleteEnrollmentResponse {
        adminEnrollmentService.deleteAdminEnrollment(id)
        return DeleteEnrollmentResponse(
            deleted = true,
            message = Messages.DELETED_ENROLLMENT,
        )
    }
}

private fun AssociationSettings.toResponse() = SettingsResponse(
    siblingDiscount = siblingDiscount,
    multiActivityDiscount = multiActivityDiscount,
    coachChildDiscount = coachChildDiscount,
    siblingMultiActivityCumulative = siblingMultiActivityCumulative,
    siblingCoachChildCumulative = siblingCoachChildCumulative,
    multiActivityCoachChildCumulative = multiActivityCoachChildCumulative,
    paymentDayOfMonth = paymentDayOfMonth,
    birthdayEmailEnabled = birthdayEmailEnabled,
)

private fun Activity.toAdminResponse(enrolledAthleteCount: Int = 0, suspendedAthleteCount: Int = 0) = ActivityResponse(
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
)

private fun Map<String, String>.requireName() =
    this["name"]?.trim() ?: throw BadRequestException(Messages.NAME_REQUIRED)

private fun Coach.toResponse() = CoachResponse(
    id = id.toString(),
    name = name,
    birthDate = birthDate?.toString(),
    sports = sports,
    phone = phone,
    email = email,
    nif = nif,
    cc = cc,
    monthlyPayment = monthlyPayment,
)
