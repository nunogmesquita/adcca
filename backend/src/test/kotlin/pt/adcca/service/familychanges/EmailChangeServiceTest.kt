package pt.adcca.service.familychanges

import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.anyOrNull
import org.mockito.kotlin.eq
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.model.Parent
import pt.adcca.model.ParentChangeActor
import pt.adcca.model.ParentChangeKind
import pt.adcca.model.ParentChangeLog
import pt.adcca.model.ParentChangeStatus
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ParentChangeLogRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.service.EmailService

/** A parent asks to change their sign-in email; an admin applies or rejects it. */
class EmailChangeServiceTest {

    private val repository: ParentChangeLogRepository = mock {
        on { save(any<ParentChangeLog>()) }.thenAnswer { it.arguments[0] }
    }
    private val parentRepository: ParentRepository = mock()
    private val emailService: EmailService = mock()
    private val service = EmailChangeService(repository, parentRepository, emailService)

    private val parent = Parent(name = "Maria", email = "maria@old.pt", relation = ParentRelation.MAE)
        .apply { id = UUID.randomUUID() }

    private fun noPending() = whenever(
        repository.findByParentIdAndKindAndStatus(
            parent.id!!,
            ParentChangeKind.EMAIL_CHANGE_REQUEST,
            ParentChangeStatus.PENDING,
        ),
    ).thenReturn(emptyList())

    private fun pendingRequest(email: String = "maria@new.pt"): ParentChangeLog {
        val request = ParentChangeLog(
            parentId = parent.id!!,
            kind = ParentChangeKind.EMAIL_CHANGE_REQUEST,
            actor = ParentChangeActor.PARENT,
            requestedEmail = email,
            status = ParentChangeStatus.PENDING,
        ).apply { id = UUID.randomUUID() }
        whenever(repository.findById(request.id!!)).thenReturn(Optional.of(request))
        whenever(parentRepository.findByIdIncludingDeleted(parent.id!!)).thenReturn(Optional.of(parent))
        return request
    }

    @Test
    fun `a request keeps the new address trimmed and lower-cased, and the current one keeps working`() {
        noPending()

        val request = service.request(parent, "  Maria@NEW.pt ", "  ")

        assertEquals("maria@new.pt", request.requestedEmail)
        assertEquals(ParentChangeStatus.PENDING, request.status)
        assertNull(request.note)
        assertEquals("maria@old.pt", parent.email)
    }

    @Test
    fun `asking for the address already in use is refused`() {
        noPending()
        assertThrows(BadRequestException::class.java) { service.request(parent, "MARIA@old.pt", null) }
    }

    @Test
    fun `a second request while one is waiting is refused`() {
        val waiting = pendingRequest()
        whenever(
            repository.findByParentIdAndKindAndStatus(
                parent.id!!,
                ParentChangeKind.EMAIL_CHANGE_REQUEST,
                ParentChangeStatus.PENDING,
            ),
        ).thenReturn(listOf(waiting))

        assertThrows(ConflictException::class.java) { service.request(parent, "other@new.pt", null) }
    }

    @Test
    fun `applying changes the sign-in email and tells both addresses`() {
        val request = pendingRequest()
        whenever(parentRepository.findByEmailIncludingDeleted("maria@new.pt")).thenReturn(Optional.empty())

        service.apply(request.id!!)

        assertEquals("maria@new.pt", parent.email)
        assertEquals(ParentChangeStatus.APPLIED, request.status)
        assertNotNull(request.resolvedAt)
        verify(emailService).sendEmailChangeResult(
            eq("maria@new.pt"), eq("Maria"), eq("maria@new.pt"), eq(true), eq(true), anyOrNull(),
        )
        verify(emailService).sendEmailChangeResult(
            eq("maria@old.pt"), eq("Maria"), eq("maria@new.pt"), eq(true), eq(false), anyOrNull(),
        )
    }

    @Test
    fun `an address another account uses is not applied`() {
        val request = pendingRequest()
        whenever(parentRepository.findByEmailIncludingDeleted("maria@new.pt")).thenReturn(Optional.of(mock()))

        assertThrows(BadRequestException::class.java) { service.apply(request.id!!) }

        assertEquals("maria@old.pt", parent.email)
        assertEquals(ParentChangeStatus.PENDING, request.status)
    }

    @Test
    fun `rejecting keeps the email and tells the current address why`() {
        val request = pendingRequest()

        service.reject(request.id!!, " Pedido duplicado ")

        assertEquals("maria@old.pt", parent.email)
        assertEquals(ParentChangeStatus.REJECTED, request.status)
        assertEquals("Pedido duplicado", request.resolutionNote)
        verify(emailService).sendEmailChangeResult(
            "maria@old.pt", "Maria", "maria@new.pt", false, false, "Pedido duplicado",
        )
    }

    @Test
    fun `a request already answered cannot be answered again`() {
        val request = pendingRequest().apply { status = ParentChangeStatus.APPLIED }

        assertThrows(BadRequestException::class.java) { service.apply(request.id!!) }
        assertThrows(BadRequestException::class.java) { service.reject(request.id!!, null) }
        verify(parentRepository, never()).saveAndFlush(any<Parent>())
    }
}
