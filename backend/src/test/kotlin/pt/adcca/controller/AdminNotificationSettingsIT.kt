package pt.adcca.controller

import java.time.LocalDate
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.never
import org.mockito.kotlin.times
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.test.context.bean.override.mockito.MockitoBean
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
import pt.adcca.model.AdminNotificationKind
import pt.adcca.model.Athlete
import pt.adcca.model.DuplicateMatchType
import pt.adcca.model.DuplicateReview
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AdminNotificationPreferenceRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.DuplicateReviewRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.service.EmailService
import pt.adcca.service.notifications.AdminNotificationEmailer
import pt.adcca.service.notifications.NotificationLine

class AdminNotificationSettingsIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var duplicateReviewRepository: DuplicateReviewRepository
    @Autowired private lateinit var preferenceRepository: AdminNotificationPreferenceRepository
    @Autowired private lateinit var emailer: AdminNotificationEmailer
    @Autowired private lateinit var jdbc: JdbcTemplate
    @MockitoBean private lateinit var emailService: EmailService

    @BeforeEach
    @AfterEach
    fun clean() {
        preferenceRepository.deleteAll()
        jdbc.update("DELETE FROM admin_notification_emailed")
        duplicateReviewRepository.deleteAll()
    }

    private fun duplicate(): DuplicateReview {
        fun athlete(name: String): Athlete {
            val parent = parentRepository.saveAndFlush(
                Parent(name = "P", email = "pref-${System.nanoTime()}@test.com", relation = ParentRelation.PAI),
            )
            return athleteRepository.saveAndFlush(
                Athlete(name = name, birthDate = LocalDate.of(2015, 1, 1), gender = Gender.M, parent = parent),
            )
        }
        val a = athlete("Pref A${System.nanoTime()}")
        val b = athlete("Pref B${System.nanoTime()}")
        return duplicateReviewRepository.saveAndFlush(
            DuplicateReview(
                newAthleteId = a.id!!,
                matchedAthleteId = b.id!!,
                pairKey = DuplicateReview.pairKeyOf(a.id!!, b.id!!),
                matchType = DuplicateMatchType.CONFIDENT,
            ),
        )
    }

    private fun save(vararg choices: Triple<AdminNotificationKind, Boolean, Boolean>) {
        val body = choices.joinToString(",", "[", "]") { (kind, bell, email) ->
            """{"kind":"$kind","inBell":$bell,"byEmail":$email}"""
        }
        mockMvc.put("/api/v1/admin/settings/notifications") {
            contentType = MediaType.APPLICATION_JSON
            content = body
        }.andExpect { status { isOk() } }
    }

    @Test
    fun `every kind starts in the bell and not emailed`() {
        mockMvc.get("/api/v1/admin/settings/notifications").andExpect {
            status { isOk() }
            jsonPath("$.kinds.length()") { value(AdminNotificationKind.entries.size) }
            jsonPath("$.kinds[0].kind") { value("DUPLICATES") }
            jsonPath("$.kinds[0].inBell") { value(true) }
            jsonPath("$.kinds[0].byEmail") { value(false) }
        }
    }

    @Test
    fun `a kind taken out of the bell leaves the bell and the badge`() {
        duplicate()
        save(Triple(AdminNotificationKind.DUPLICATES, false, false))

        mockMvc.get("/api/v1/admin/notifications").andExpect {
            status { isOk() }
            jsonPath("$.duplicates.total") { value(0) }
            jsonPath("$.badgeCount") { value(0) }
        }
        mockMvc.get("/api/v1/admin/settings/notifications").andExpect {
            jsonPath("$.kinds[0].inBell") { value(false) }
        }
    }

    @Test
    fun `turning email on skips what is already pending and emails only what appears later, once`() {
        whenever(emailService.sendAdminNotifications(any())).thenReturn(true)
        duplicate()
        save(Triple(AdminNotificationKind.DUPLICATES, true, true))

        emailer.emailNew()
        verify(emailService, never()).sendAdminNotifications(any())

        val fresh = duplicate()
        emailer.emailNew()
        emailer.emailNew()

        val sent = argumentCaptor<Map<AdminNotificationKind, List<NotificationLine>>>()
        verify(emailService, times(1)).sendAdminNotifications(sent.capture())
        assertEquals(listOf(fresh.id.toString()), sent.firstValue[AdminNotificationKind.DUPLICATES]!!.map { it.key })
    }

    @Test
    fun `kinds not emailed send nothing`() {
        duplicate()
        emailer.emailNew()
        verify(emailService, never()).sendAdminNotifications(any())
    }
}
