package pt.adcca.service.parentportal

import java.math.BigDecimal
import java.time.LocalDate
import java.time.ZoneId
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.BusinessTime
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.controller.dto.PortalActivityLabel
import pt.adcca.controller.dto.PortalAlert
import pt.adcca.controller.dto.PortalAlertKind
import pt.adcca.controller.dto.PortalSibling
import pt.adcca.controller.dto.PortalAthleteResponse
import pt.adcca.controller.dto.PortalAttendanceMonth
import pt.adcca.controller.dto.PortalAttendanceResponse
import pt.adcca.controller.dto.PortalAttendanceSession
import pt.adcca.controller.dto.PortalAttendanceStatus
import pt.adcca.controller.dto.PortalCamp
import pt.adcca.controller.dto.PortalFeriasOffer
import pt.adcca.model.FeriasOfferStatus
import pt.adcca.controller.dto.PortalCampKind
import pt.adcca.controller.dto.PortalChildSummary
import pt.adcca.controller.dto.PortalConsents
import pt.adcca.controller.dto.PortalCredit
import pt.adcca.controller.dto.PortalCreditsResponse
import pt.adcca.controller.dto.PortalDocument
import pt.adcca.controller.dto.PortalEmd
import pt.adcca.controller.dto.PortalEnrollment
import pt.adcca.controller.dto.PortalEquipmentOrder
import pt.adcca.controller.dto.PortalGuardianRole
import pt.adcca.controller.dto.PortalMeResponse
import pt.adcca.controller.dto.PortalMeasurement
import pt.adcca.controller.dto.PortalMeasurements
import pt.adcca.controller.dto.PortalOrderLine
import pt.adcca.controller.dto.PortalSeasonsResponse
import pt.adcca.controller.dto.PortalTeam
import pt.adcca.controller.dto.ScheduleSlotPublicResponse
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.OrderItem
import pt.adcca.model.OrderKit
import pt.adcca.model.Parent
import pt.adcca.model.ParentChangeKind
import pt.adcca.model.ParentChangeStatus
import pt.adcca.model.enums.AttendanceStatus
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EmdStatus
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.MeasurementKind
import pt.adcca.repository.AthleteEmdRepository
import pt.adcca.repository.AthleteMeasurementRepository
import pt.adcca.repository.ColoniasEnrollmentRepository
import pt.adcca.repository.DocumentRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.EquipmentOrderRepository
import pt.adcca.repository.FeriasDesportivasEnrollmentRepository
import pt.adcca.repository.ParentChangeLogRepository
import pt.adcca.repository.ParentCreditRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamAthleteRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.service.EmdService
import pt.adcca.service.DocumentService
import pt.adcca.service.SportRules
import pt.adcca.service.cc.CcExpiryService

/** The parent portal's read-only views of one family: the parent, the children, orders and camps. */
@Service
@Suppress("LongParameterList", "TooManyFunctions")
class ParentPortalService(
    private val enrollmentRepository: EnrollmentRepository,
    private val submissionRepository: EnrollmentSubmissionRepository,
    private val teamAthleteRepository: TeamAthleteRepository,
    private val seasonRepository: SeasonRepository,
    private val emdService: EmdService,
    private val emdRepository: AthleteEmdRepository,
    private val measurementRepository: AthleteMeasurementRepository,
    private val documentRepository: DocumentRepository,
    private val athleteRepository: pt.adcca.repository.AthleteRepository,
    private val attendanceRepository: SessionAttendanceRepository,
    private val eventRepository: TeamEventRepository,
    private val creditRepository: ParentCreditRepository,
    private val equipmentOrderRepository: EquipmentOrderRepository,
    private val feriasRepository: FeriasDesportivasEnrollmentRepository,
    private val coloniasRepository: ColoniasEnrollmentRepository,
    private val changeLogRepository: ParentChangeLogRepository,
    private val teamRepository: pt.adcca.repository.TeamRepository,
    private val feeCalculationService: pt.adcca.service.FeeCalculationService,
    private val documentService: DocumentService,
    private val auth: ParentPortalAuth,
    private val coGuardianRepository: pt.adcca.repository.AthleteCoGuardianRepository,
    private val feriasBillingService: pt.adcca.service.FeriasBillingService,
    private val feriasOfferRepository: pt.adcca.repository.FeriasOfferRepository,
) {

    @Transactional(readOnly = true)
    fun me(parent: Parent): PortalMeResponse {
        val season = activeSeason()
        val children = children(parent)
        val enrollments = enrollmentRepository.findByAthleteIdIn(children.map { it.id!! }).groupBy { it.athlete.id }
        val photos = documentService.getPhotoUrls(EntityType.ATHLETE, children.mapNotNull { it.id })
        val pendingConsents = children.filter { child ->
            child.deletedAt == null &&
                submissionRepository.findByAthleteId(child.id!!)
                    .maxByOrNull { it.createdAt ?: java.time.Instant.EPOCH }?.consentsPending == true
        }.mapNotNull { it.id }.toSet()
        val summaries = children.map { child ->
            val current = enrollments[child.id].orEmpty()
                .filter { it.activity.season == season && it.status in LIVE }
            val main = auth.isMain(parent, child)
            PortalChildSummary(
                id = child.id!!,
                name = child.name,
                birthDate = child.birthDate,
                archived = child.deletedAt != null,
                activities = current.map { PortalActivityLabel(it.label(), it.status == EnrollmentStatus.WAITLISTED) },
                // Renewing bills the main guardian, so only they are offered it.
                renewable = main && season != null && current.isEmpty(),
                photoUrl = photos[child.id],
                role = role(main),
                consentsPending = child.id in pendingConsents,
            )
        }
        return PortalMeResponse(
            id = parent.id!!, version = parent.version, name = parent.name, email = parent.email,
            phone = parent.phone, nif = parent.nif,
            cc = parent.cc, ccValidity = parent.ccValidity, address = parent.address,
            postalCode = parent.postalCode, city = parent.city, relation = parent.relation.name,
            whatsAppConsent = parent.whatsAppConsent, archived = parent.deletedAt != null,
            activeSeason = season, children = summaries,
            pendingEmailChange = changeLogRepository.findByParentIdAndKindAndStatus(
                parent.id!!,
                ParentChangeKind.EMAIL_CHANGE_REQUEST,
                ParentChangeStatus.PENDING,
            ).firstOrNull()?.requestedEmail,
            alerts = alerts(children.filter { it.deletedAt == null }),
            ccDocument = ownCard(parent.id!!),
        )
    }

    /**
     * The child's siblings, as the admin links them (same main guardian, or linked by hand), kept to
     * the children this guardian already sees in the portal.
     */
    private fun siblings(parent: Parent, athlete: Athlete): List<PortalSibling> {
        val visible = children(parent).filter { it.id != athlete.id && it.deletedAt == null }
        val linked = athleteRepository.findLinkedSiblingIds(athlete.id!!).toSet()
        val siblings = visible.filter { it.id in linked || it.parent.id == athlete.parent.id }
        val photos = documentService.getPhotoUrls(EntityType.ATHLETE, siblings.mapNotNull { it.id })
        return siblings.map { PortalSibling(it.id!!, it.name, photos[it.id]) }
    }

    /** The guardian's own Cartão de Cidadão file, if the club has one. */
    private fun ownCard(parentId: UUID): PortalDocument? {
        val card = documentRepository.findByEntityTypeAndEntityIdAndDocType(
            EntityType.PARENT,
            parentId,
            DocumentType.CITIZEN_CARD,
        )?.takeIf { it.status == DocumentStatus.ACTIVE } ?: return null
        val url = documentService.getDownloadUrls(listOf(card.id!!))[card.id]
        return PortalDocument(card.id!!, card.docType.name, card.uploadedAt, url, card.fileName, card.contentType)
    }

    @Transactional(readOnly = true)
    fun athlete(parent: Parent, athlete: Athlete): PortalAthleteResponse {
        val id = athlete.id!!
        val main = auth.isMain(parent, athlete)
        val season = activeSeason()
        val latest = submissionRepository.findByAthleteId(id).maxByOrNull { it.createdAt ?: java.time.Instant.EPOCH }
        val emd = emdRepository.findByAthleteId(id)
        // A team may train on its own days; the activity's timetable then lists every team's slots.
        val memberships = teamAthleteRepository.findByIdAthleteId(id)
        val teamSchedules = memberships
            .mapNotNull { ta -> ta.team.schedule?.let { ta.team.activity.id to it } }
            .toMap()
        val enrollments = enrollmentRepository.findByAthleteId(id)
        // What is billed, with discounts and overrides, rather than the activity's list price.
        val payments = feeCalculationService.getAthletePayments(id)
        val fees = payments.enrollments.associate {
            UUID.fromString(it.enrollmentId) to it.feeBreakdown.totalMonthlyFee
        }
        // An activity with teams but none of them the child's yet: the club still has to choose one.
        val placed = memberships.map { it.team.activity.id }.toSet()
        val withTeams = teamRepository.findByActivityIdIn(enrollments.map { it.activity.id!! }.toSet())
            .map { it.activity.id }.toSet()
        return PortalAthleteResponse(
            id = id, version = athlete.version, name = athlete.name, birthDate = athlete.birthDate,
            photoUrl = documentService.getPhotoUrls(EntityType.ATHLETE, listOf(id))[id],
            gender = athlete.gender.name,
            schoolYear = athlete.schoolYear, nif = athlete.nif, cc = athlete.cc, ccValidity = athlete.ccValidity,
            address = athlete.address, zipCode = athlete.zipCode, city = athlete.city, phone = athlete.phone,
            archived = athlete.deletedAt != null,
            monthlyTotal = payments.totalMonthlyFee.takeIf { payments.enrollments.isNotEmpty() },
            enrollments = enrollments
                .sortedWith(compareByDescending<Enrollment> { it.activity.season }.thenBy { it.activity.sport })
                .map { e ->
                    val pending = e.activity.id in withTeams && e.activity.id !in placed
                    e.toPortal(teamSchedules[e.activity.id], pending, fees[e.id], main)
                },
            teams = season?.let { s ->
                teamAthleteRepository.findByAthleteIdAndSeason(id, s).map {
                    PortalTeam(it.team.name, "${it.team.activity.sport} ${it.team.activity.level}", it.jerseyNumber)
                }
            }.orEmpty(),
            emd = PortalEmd(
                emdService.statuses(listOf(id))[id] ?: EmdStatus.MISSING,
                emd?.expiresOn,
                applies = enrollments.any {
                    it.status == EnrollmentStatus.ACTIVE && it.activity.season == season &&
                        SportRules.needsEmd(it.activity.sport)
                },
            ),
            consents = PortalConsents(
                image = latest?.consentImage == true,
                givenAt = latest?.consentedAt ?: latest?.createdAt,
                pending = latest?.consentsPending == true,
            ),
            measurements = measurements(id),
            documents = documents(id),
            role = role(main),
            coGuardians = if (main) coGuardianNames(id) else emptyList(),
            siblings = siblings(parent, athlete),
        )
    }

    /** Attendance of [athlete] in [season] (the active one by default), month by month and per session. */
    @Transactional(readOnly = true)
    fun attendance(athlete: Athlete, season: String?): PortalAttendanceResponse {
        val wanted = season ?: activeSeason()
        val teams = teamAthleteRepository.findByIdAthleteId(athlete.id!!)
            .filter { wanted == null || it.team.activity.season == wanted }
            .associate { it.team.id!! to it.team.name }
        val rows = attendanceRepository.findByAthleteId(athlete.id!!)
        val events = eventRepository.findAllById(rows.map { it.eventId }).filter { it.teamId in teams }
            .associateBy { it.id!! }
        val sessions = rows.mapNotNull { row ->
            val event = events[row.eventId] ?: return@mapNotNull null
            PortalAttendanceSession(
                date = event.startsAt.atZone(LISBON).toLocalDate(),
                team = teams.getValue(event.teamId),
                status = row.status.toPortal(),
            )
        }.sortedByDescending { it.date }
        val months = sessions.groupBy { it.date.toString().substring(0, MONTH_KEY_LENGTH) }
            .map { (month, list) ->
                PortalAttendanceMonth(
                    month = month,
                    present = list.count { it.status == PortalAttendanceStatus.PRESENT },
                    late = list.count { it.status == PortalAttendanceStatus.LATE },
                    excused = list.count { it.status == PortalAttendanceStatus.EXCUSED },
                    absent = list.count { it.status == PortalAttendanceStatus.ABSENT },
                )
            }.sortedByDescending { it.month }
        return PortalAttendanceResponse(months, sessions)
    }

    @Transactional(readOnly = true)
    fun credits(parent: Parent): PortalCreditsResponse {
        val credits = creditRepository.findByParentId(parent.id!!).sortedByDescending { it.createdAt }
        return PortalCreditsResponse(
            available = credits.fold(BigDecimal.ZERO) { sum, c -> sum + c.remaining },
            credits = credits.map { PortalCredit(it.amount, it.remaining, it.reason, it.createdAt) },
        )
    }

    @Transactional(readOnly = true)
    fun equipmentOrders(parent: Parent): List<PortalEquipmentOrder> {
        val childIds = children(parent).mapNotNull { it.id }.toSet()
        val orders = equipmentOrderRepository.findByParentId(parent.id!!) +
            childIds.flatMap { equipmentOrderRepository.findByAthleteId(it) }
        return orders.distinctBy { it.id }.sortedByDescending { it.createdAt }.map { order ->
            PortalEquipmentOrder(
                id = order.id!!,
                athleteId = order.athlete?.id,
                athleteName = order.athlete?.name ?: order.recipientName,
                createdAt = order.createdAt,
                status = order.status.name,
                paymentStatus = order.paymentStatus.name,
                lines = order.kits.map { kit -> kitLine(kit, order.items.filter { it.kitGroup == kit.group }) } +
                    order.items.filter { !it.isKitItem }
                        .map { PortalOrderLine(it.name, it.size, it.quantity, it.delivered, it.deliveredOn) },
                total = order.overrideAmount ?: order.totalAmount,
            )
        }
    }

    private fun PortalCamp.withPayment(payment: pt.adcca.service.FeriasPaymentSummary) = copy(
        paymentStatus = payment.status.name,
        amountDue = payment.due,
        refundPending = payment.refundPending,
    )

    @Transactional(readOnly = true)
    fun camps(parent: Parent): List<PortalCamp> {
        val coIds = auth.coChildIds(parent)
        val ferias = (
            feriasRepository.findByParentId(parent.id!!) + coIds.flatMap { feriasRepository.findByAthleteId(it) }
            ).distinctBy { it.id }.map {
            PortalCamp(
                id = it.id!!, kind = PortalCampKind.FERIAS_DESPORTIVAS, edition = it.edition.name,
                startDate = it.edition.startDate, endDate = it.edition.endDate,
                childName = it.athlete?.name ?: it.childName, athleteId = it.athlete?.id,
                status = it.status.name, waitlisted = it.waitlisted, amount = it.totalAmount,
            ).withPayment(feriasBillingService.summary(it)).copy(
                days = it.selectedDays.map(LocalDate::parse),
                // Only the main EE answers offers (co-guardians "edit and pay, no emails").
                offer = if (it.waitlisted && it.parent.id == parent.id) {
                    feriasOfferRepository.findByWaitlistedEnrollmentIdAndStatus(it.id!!, FeriasOfferStatus.OPEN)
                        .firstOrNull()
                        ?.let { offer ->
                            PortalFeriasOffer(
                                offer.id!!,
                                offer.days.map(LocalDate::parse),
                                offer.expiresAt,
                            )
                        }
                } else {
                    null
                },
            )
        }
        val colonias = (
            coloniasRepository.findByParentId(parent.id!!) + coIds.flatMap { coloniasRepository.findByAthleteId(it) }
            ).distinctBy { it.id }.map {
            PortalCamp(
                id = it.id!!, kind = PortalCampKind.COLONIAS, edition = it.edition.name,
                startDate = it.edition.startDate, endDate = it.edition.endDate,
                childName = it.athlete?.name ?: it.childName, athleteId = it.athlete?.id,
                status = it.status.name, waitlisted = it.waitlisted, amount = it.amount,
            )
        }
        return (ferias + colonias).sortedByDescending { it.startDate }
    }

    /** The active season first, then every other season the family has an enrolment in. */
    @Transactional(readOnly = true)
    fun seasons(parent: Parent): PortalSeasonsResponse {
        val active = activeSeason()
        val own = enrollmentRepository.findByAthleteIdIn(children(parent).map { it.id!! })
            .map { it.activity.season }
        return PortalSeasonsResponse(active, (listOfNotNull(active) + own).distinct().sortedDescending())
    }

    /** The frozen copy of a submission of one of [parent]'s children; 404 for another family's. */
    @Transactional(readOnly = true)
    fun original(parent: Parent, submissionId: UUID): Map<String, Any?> {
        val submission = submissionRepository.findById(submissionId).orElse(null)
            ?.takeIf { it.athlete.parent.id == parent.id || it.parent.id == parent.id }
            ?: throw NotFoundException(Messages.ENROLLMENT_NOT_FOUND.format(submissionId))
        val snapshot = submission.snapshot
            ?: throw NotFoundException(Messages.ENROLLMENT_NOT_FOUND.format(submissionId))
        // Sent by another guardian (before a change of guardian): their own identity stays theirs.
        return if (submission.parent.id == parent.id) snapshot else withoutGuardianIdentity(snapshot)
    }

    private fun withoutGuardianIdentity(snapshot: Map<String, Any?>): Map<String, Any?> {
        val guardian = snapshot["parent"] as? Map<*, *> ?: return snapshot
        val kept = guardian.filterKeys { it in SHAREABLE_GUARDIAN_FIELDS }
        return snapshot + ("parent" to kept)
    }

    /** Every child [parent] may see, co-guarded ones included: live ones first, then by name. */
    fun children(parent: Parent): List<Athlete> =
        auth.children(parent)
            .sortedWith(compareBy<Athlete> { it.deletedAt != null }.thenBy { it.name })

    /** The children [parent] is the main guardian of: the only ones they can buy something for. */
    fun mainChildren(parent: Parent): List<Athlete> = children(parent).filter { auth.isMain(parent, it) }

    fun activeSeason(): String? = seasonRepository.findByIsActiveTrue().map { it.name }.orElse(null)

    private fun alerts(children: List<Athlete>): List<PortalAlert> {
        val today = LocalDate.now(BusinessTime.ZONE_ID)
        val ids = children.mapNotNull { it.id }
        val emds = emdRepository.findByAthleteIdIn(ids).associateBy { it.athleteId }
        val statuses = emdService.statuses(ids)
        val current = enrollmentRepository.findByAthleteIdIn(ids)
            .filter { it.status == EnrollmentStatus.ACTIVE && it.activity.season == activeSeason() }
        val enrolled = current.map { it.athlete.id }.toSet()
        val needsEmd = current.filter { SportRules.needsEmd(it.activity.sport) }.map { it.athlete.id }.toSet()
        return children.filter { it.id in enrolled }.flatMap { child ->
            val cc = child.ccValidity?.let { validity ->
                when {
                    validity.isBefore(
                        today,
                    ) -> PortalAlert(PortalAlertKind.CC_EXPIRED, child.id!!, child.name, validity)
                    validity.isBefore(today.plusDays(CcExpiryService.WARNING_DAYS)) ->
                        PortalAlert(PortalAlertKind.CC_EXPIRING, child.id!!, child.name, validity)
                    else -> null
                }
            }
            val emdDate = emds[child.id]?.expiresOn
            val emd = when (statuses[child.id].takeIf { child.id in needsEmd }) {
                EmdStatus.EXPIRING -> PortalAlert(PortalAlertKind.EMD_EXPIRING, child.id!!, child.name, emdDate)
                EmdStatus.EXPIRED -> PortalAlert(PortalAlertKind.EMD_EXPIRED, child.id!!, child.name, emdDate)
                EmdStatus.MISSING -> PortalAlert(PortalAlertKind.EMD_MISSING, child.id!!, child.name, null)
                else -> null
            }
            listOfNotNull(cc, emd)
        }
    }

    private fun documents(athleteId: UUID): List<PortalDocument> {
        val docs = documentRepository.findByEntityTypeAndEntityId(EntityType.ATHLETE, athleteId)
            .filter { it.status == DocumentStatus.ACTIVE && it.docType in PARENT_DOCUMENTS }
        val urls = documentService.getDownloadUrls(docs.map { it.id!! })
        return docs.map {
            PortalDocument(it.id!!, it.docType.name, it.uploadedAt, urls[it.id], it.fileName, it.contentType)
        }
    }

    private fun role(main: Boolean) = if (main) PortalGuardianRole.MAIN else PortalGuardianRole.CO

    /** Shown to the main guardian only: a co-guardian never sees who else follows the child. */
    private fun coGuardianNames(athleteId: UUID): List<String> =
        coGuardianRepository.findByAthleteId(athleteId).map { it.parent.name }.sorted()

    private fun measurements(athleteId: UUID): PortalMeasurements {
        fun latest(kind: MeasurementKind) = measurementRepository
            .findByAthleteIdAndKindOrderByMeasuredOnDescCreatedAtDesc(athleteId, kind)
            .firstOrNull()?.let { PortalMeasurement(it.value, it.measuredOn) }
        return PortalMeasurements(latest(MeasurementKind.HEIGHT), latest(MeasurementKind.WEIGHT))
    }

    private fun Enrollment.toPortal(
        teamSchedule: List<pt.adcca.model.ScheduleSlot>?,
        teamPending: Boolean,
        billedFee: java.math.BigDecimal?,
        main: Boolean,
    ) = PortalEnrollment(
        id = id!!,
        submissionId = submission.id!!,
        // The original form holds the main guardian's own details: theirs to see only.
        hasOriginal = main && submission.snapshot != null,
        season = activity.season,
        activity = label(),
        status = status.name,
        monthlyFee = billedFee ?: activity.price,
        // Until the child has a team, the activity's timetable is every team's slots, not theirs.
        schedule = if (teamPending) {
            emptyList()
        } else {
            (teamSchedule ?: activity.schedule)
                .map { ScheduleSlotPublicResponse(it.weekday.name, it.startTime, it.endTime) }
        },
        teamPending = teamPending,
        location = activity.location,
        startDate = effectiveStartDate,
        cancelledAt = cancelledAt,
        submittedAt = submission.createdAt,
    )

    /** A kit counts as delivered once all its articles are, on the day the last one was. */
    private fun kitLine(kit: OrderKit, articles: List<OrderItem>): PortalOrderLine {
        val delivered = articles.isNotEmpty() && articles.all { it.delivered }
        val on = if (delivered) articles.mapNotNull { it.deliveredOn }.maxOrNull() else null
        return PortalOrderLine(kit.group, null, kit.quantity, delivered, on)
    }

    private fun Enrollment.label() = "${activity.sport} ${activity.level}"

    private fun AttendanceStatus.toPortal() = when (this) {
        AttendanceStatus.PRESENT -> PortalAttendanceStatus.PRESENT
        AttendanceStatus.LATE -> PortalAttendanceStatus.LATE
        AttendanceStatus.EXCUSED, AttendanceStatus.INJURED -> PortalAttendanceStatus.EXCUSED
        AttendanceStatus.ABSENT -> PortalAttendanceStatus.ABSENT
    }

    private companion object {
        val LIVE = setOf(EnrollmentStatus.ACTIVE, EnrollmentStatus.WAITLISTED)

        /** What another guardian's part of a snapshot keeps: who they are, not their ids or contacts. */
        val SHAREABLE_GUARDIAN_FIELDS = setOf("name", "relation")
        val PARENT_DOCUMENTS = setOf(DocumentType.PHOTO, DocumentType.CITIZEN_CARD)
        val LISBON: ZoneId = ZoneId.of("Europe/Lisbon")
        const val MONTH_KEY_LENGTH = 7
    }
}
