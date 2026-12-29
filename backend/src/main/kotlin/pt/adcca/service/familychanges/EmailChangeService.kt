package pt.adcca.service.familychanges

import java.time.Instant
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.FieldChange
import pt.adcca.model.Parent
import pt.adcca.model.ParentChangeActor
import pt.adcca.model.ParentChangeKind
import pt.adcca.model.ParentChangeLog
import pt.adcca.model.ParentChangeStatus
import pt.adcca.repository.ParentChangeLogRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.service.AthleteEventService
import pt.adcca.service.EmailService
import pt.adcca.service.runAfterCommit
import pt.adcca.service.trimToNull

/**
 * The sign-in email is the parent's identity in the portal, so a parent cannot change it alone: they
 * ask, and an admin applies or rejects the request. Until then the current email keeps working.
 */
@Service
class EmailChangeService(
    private val repository: ParentChangeLogRepository,
    private val parentRepository: ParentRepository,
    private val emailService: EmailService,
) {

    @Transactional
    fun request(parent: Parent, rawEmail: String, note: String?): ParentChangeLog {
        val email = rawEmail.trim().lowercase()
        if (email == parent.email) throw BadRequestException(Messages.PARENT_PORTAL_EMAIL_SAME)
        if (pending(parent.id!!).isNotEmpty()) throw ConflictException(Messages.PARENT_PORTAL_EMAIL_REQUEST_PENDING)
        return repository.save(
            ParentChangeLog(
                parentId = parent.id!!,
                kind = ParentChangeKind.EMAIL_CHANGE_REQUEST,
                actor = ParentChangeActor.PARENT,
                changes = listOf(FieldChange("email", parent.email, email)),
                requestedEmail = email,
                note = note.trimToNull(),
                status = ParentChangeStatus.PENDING,
            ),
        )
    }

    /** Requests still waiting for an admin, oldest first. */
    @Transactional(readOnly = true)
    fun allPending(): List<ParentChangeLog> =
        repository.findAll()
            .filter { it.kind == ParentChangeKind.EMAIL_CHANGE_REQUEST && it.status == ParentChangeStatus.PENDING }
            .sortedBy { it.createdAt }

    @Transactional
    fun apply(requestId: UUID) {
        val request = pendingRequest(requestId)
        val parent = parentRepository.findByIdIncludingDeleted(request.parentId)
            .orElseThrow { NotFoundException(Messages.PARENT_NOT_FOUND.format(request.parentId)) }
        val newEmail = request.requestedEmail!!
        if (parentRepository.findByEmailIncludingDeleted(newEmail).isPresent) {
            throw BadRequestException(Messages.PARENT_EMAIL_EXISTS.format(newEmail))
        }
        val oldEmail = parent.email
        parent.email = newEmail
        parentRepository.saveAndFlush(parent)
        resolve(request, ParentChangeStatus.APPLIED, null)
        runAfterCommit {
            emailService.sendEmailChangeResult(
                newEmail,
                parent.name,
                newEmail,
                applied = true,
                toNewAddress = true,
                reason = null,
            )
            emailService.sendEmailChangeResult(
                oldEmail,
                parent.name,
                newEmail,
                applied = true,
                toNewAddress = false,
                reason = null,
            )
        }
    }

    @Transactional
    fun reject(requestId: UUID, reason: String?) {
        val request = pendingRequest(requestId)
        val parent = parentRepository.findByIdIncludingDeleted(request.parentId)
            .orElseThrow { NotFoundException(Messages.PARENT_NOT_FOUND.format(request.parentId)) }
        val why = reason.trimToNull()
        resolve(request, ParentChangeStatus.REJECTED, why)
        runAfterCommit {
            emailService.sendEmailChangeResult(
                parent.email,
                parent.name,
                request.requestedEmail!!,
                applied = false,
                toNewAddress = false,
                reason = why,
            )
        }
    }

    private fun pending(parentId: UUID) = repository.findByParentIdAndKindAndStatus(
        parentId,
        ParentChangeKind.EMAIL_CHANGE_REQUEST,
        ParentChangeStatus.PENDING,
    )

    private fun pendingRequest(id: UUID): ParentChangeLog {
        val request = repository.findById(id).orElseThrow { NotFoundException(Messages.PARENT_CHANGE_NOT_FOUND) }
        if (request.kind != ParentChangeKind.EMAIL_CHANGE_REQUEST || request.status != ParentChangeStatus.PENDING) {
            throw BadRequestException(Messages.PARENT_CHANGE_NOT_PENDING)
        }
        return request
    }

    private fun resolve(request: ParentChangeLog, status: ParentChangeStatus, note: String?) {
        val now = Instant.now()
        val actor = AthleteEventService.currentActor()
        request.status = status
        request.resolutionNote = note
        request.resolvedAt = now
        request.resolvedBy = actor
        request.seenAt = now
        request.seenBy = actor
    }
}
