package pt.adcca.service.parentportal

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.PortalAthleteUpdate
import pt.adcca.controller.dto.PortalParentUpdate
import pt.adcca.controller.dto.validation.PtNifs
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.ForbiddenException
import pt.adcca.error.Messages
import pt.adcca.model.Athlete
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.Parent
import pt.adcca.model.ParentChangeActor
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.service.familychanges.FamilyChangeLogService
import pt.adcca.service.familychanges.FamilyFields

/**
 * A parent's own edits in the portal. Every field but the sign-in email is editable (that one goes
 * through a request to the club). Each save is checked against the version the parent loaded, so a
 * change the club made in between is not overwritten, and is recorded in the family change log for
 * the admin bell.
 *
 * A parent with no child in the club may still fix their contacts, so emails and receipts reach
 * them; their children's data waits until a renewal brings them back.
 */
@Service
class ParentSelfEditService(
    private val parentRepository: ParentRepository,
    private val athleteRepository: AthleteRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val portalService: ParentPortalService,
    private val changeLog: FamilyChangeLogService,
) {

    @Transactional
    fun updateParent(parent: Parent, request: PortalParentUpdate) {
        requireCurrent(request.version, parent.version)
        checkChanged(parent.phone, request.phone, PHONE, Messages.PHONE_INVALID)
        checkChanged(parent.nif, request.nif, PtNifs::isValid, Messages.NIF_INVALID)
        checkChanged(parent.cc, request.cc, CC, Messages.CC_INVALID)
        val before = FamilyFields.of(parent)
        parent.phone = request.phone.clean()
        parent.address = request.address.clean()
        parent.postalCode = request.postalCode.clean()
        parent.city = request.city.clean()
        parent.whatsAppConsent = request.whatsAppConsent
        if (parent.deletedAt == null) {
            parent.name = request.name.trim()
            parent.nif = request.nif.clean()
            parent.cc = request.cc.clean()
            parent.ccValidity = request.ccValidity
            parent.relation = ParentRelation.valueOf(request.relation)
        } else if (identityChanged(parent, request)) {
            throw ForbiddenException(Messages.PARENT_PORTAL_ARCHIVED_CONTACTS_ONLY)
        }
        parentRepository.saveAndFlush(parent)
        changeLog.recordEdit(parent.id!!, null, ParentChangeActor.PARENT, before, FamilyFields.of(parent))
    }

    @Transactional
    fun updateAthlete(parent: Parent, athlete: Athlete, request: PortalAthleteUpdate) {
        if (athlete.deletedAt != null) throw ForbiddenException(Messages.PARENT_PORTAL_CHILD_LOCKED)
        requireCurrent(request.version, athlete.version)
        checkChanged(athlete.phone, request.phone, PHONE, Messages.PHONE_INVALID)
        checkChanged(athlete.nif, request.nif, PtNifs::isValid, Messages.NIF_INVALID)
        checkChanged(athlete.cc, request.cc, CC, Messages.CC_INVALID)
        checkChanged(athlete.zipCode, request.zipCode, ZIP_CODE, Messages.ATHLETE_ZIP_CODE_INVALID)
        // A birth date that takes the child out of an activity's age group changes their escalão and
        // eligibility: that goes through the club, not a portal edit.
        if (request.birthDate != athlete.birthDate && outOfAgeGroup(athlete, request.birthDate)) {
            throw BadRequestException(Messages.PARENT_PORTAL_BIRTH_DATE_AGE_GROUP)
        }
        val before = FamilyFields.of(athlete)
        athlete.name = request.name.trim()
        athlete.birthDate = request.birthDate
        athlete.gender = Gender.valueOf(request.gender)
        athlete.schoolYear = request.schoolYear.clean()
        athlete.nif = request.nif.clean()
        athlete.cc = request.cc.clean()
        // A new validity answers any pending "send us your new CC" request.
        if (request.ccValidity != athlete.ccValidity) athlete.ccRenewalRequestedAt = null
        athlete.ccValidity = request.ccValidity
        athlete.address = request.address.clean()
        athlete.zipCode = request.zipCode.clean()
        athlete.city = request.city.clean()
        athlete.phone = request.phone.clean()
        athleteRepository.saveAndFlush(athlete)
        changeLog.recordEdit(parent.id!!, athlete.id, ParentChangeActor.PARENT, before, FamilyFields.of(athlete), false)
    }

    /** Whether the child's birth year no longer fits one of their activities in the active season. */
    private fun outOfAgeGroup(athlete: Athlete, birthDate: java.time.LocalDate): Boolean {
        val season = portalService.activeSeason() ?: return false
        return enrollmentRepository.findActiveOrWaitlistedByAthleteIdAndSeason(athlete.id!!, season)
            .filter { it.status == EnrollmentStatus.ACTIVE || it.status == EnrollmentStatus.WAITLISTED }
            .any { it.activity.birthYears.isNotEmpty() && birthDate.year !in it.activity.birthYears }
    }

    private fun identityChanged(parent: Parent, request: PortalParentUpdate): Boolean =
        parent.name != request.name.trim() ||
            parent.nif != request.nif.clean() ||
            parent.cc != request.cc.clean() ||
            parent.ccValidity != request.ccValidity ||
            parent.relation.name != request.relation

    private fun requireCurrent(sent: Long?, current: Long) {
        if (sent == null) throw BadRequestException(Messages.PARENT_PORTAL_STALE)
        if (sent != current) throw ConflictException(Messages.PARENT_PORTAL_STALE, STALE)
    }

    private fun String?.clean(): String? = this?.trim()?.ifBlank { null }

    /** A value the parent typed must have the right format; one left as it was is not re-checked. */
    private fun checkChanged(current: String?, sent: String?, format: Regex, message: String) =
        checkChanged(current, sent, { format.matches(it) }, message)

    private fun checkChanged(current: String?, sent: String?, valid: (String) -> Boolean, message: String) {
        val value = sent.clean() ?: return
        if (value != current && !valid(value)) throw BadRequestException(message)
    }

    companion object {
        const val STALE = "PORTAL_STALE"
        private val PHONE = Regex("^9\\d{8}$")
        private val CC = Regex("^\\d{8}\\s?[A-Z0-9]\\s?[A-Z0-9]{2}\\s?[A-Z0-9]$")
        private val ZIP_CODE = Regex("^\\d{4}-\\d{3}$")
    }
}
