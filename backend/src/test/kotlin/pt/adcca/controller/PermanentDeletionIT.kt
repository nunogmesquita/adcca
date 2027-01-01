package pt.adcca.controller

import ch.qos.logback.classic.Logger
import ch.qos.logback.classic.spi.ILoggingEvent
import ch.qos.logback.core.read.ListAppender
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.time.YearMonth
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.core.io.ClassPathResource
import org.springframework.http.MediaType
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.test.context.bean.override.mockito.MockitoBean
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.AthleteEventType
import pt.adcca.model.ColoniasEdition
import pt.adcca.model.ColoniasEnrollment
import pt.adcca.model.ColoniasEnrollmentStatus
import pt.adcca.model.Document
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.EquipmentOrder
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.PaymentStatus
import pt.adcca.model.FeriasDesportivasEdition
import pt.adcca.model.FeriasDesportivasEnrollment
import pt.adcca.model.FeriasDesportivasEnrollmentStatus
import pt.adcca.model.FeriasDesportivasType
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteEventRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.ColoniasEditionRepository
import pt.adcca.repository.ColoniasEnrollmentRepository
import pt.adcca.repository.DocumentRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.EquipmentOrderRepository
import pt.adcca.repository.FeriasDesportivasEditionRepository
import pt.adcca.repository.FeriasDesportivasEnrollmentRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.service.PermanentDeletionService
import pt.adcca.service.StorageService

/** Permanent delete: gone when nothing needs the record, anonymized when records do. */
class PermanentDeletionIT : IntegrationTestBase() {

    @Autowired private lateinit var documentRepository: DocumentRepository
    @MockitoBean private lateinit var storageService: StorageService
    @Autowired private lateinit var mockMvc: MockMvc
    @Autowired private lateinit var jdbc: JdbcTemplate
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var enrollmentRepository: EnrollmentRepository
    @Autowired private lateinit var invoiceRepository: InvoiceRepository
    @Autowired private lateinit var equipmentOrderRepository: EquipmentOrderRepository
    @Autowired private lateinit var athleteEventRepository: AthleteEventRepository
    @Autowired private lateinit var coloniasEditionRepository: ColoniasEditionRepository
    @Autowired private lateinit var coloniasEnrollmentRepository: ColoniasEnrollmentRepository
    @Autowired private lateinit var feriasEditionRepository: FeriasDesportivasEditionRepository
    @Autowired private lateinit var feriasEnrollmentRepository: FeriasDesportivasEnrollmentRepository

    @Test
    fun `only an archived athlete can be deleted`() {
        val athlete = athlete(parent(), archived = false)
        mockMvc.delete("/api/v1/admin/athletes/${athlete.id}/permanent").andExpect { status { isBadRequest() } }
    }

    @Test
    fun `an athlete nothing refers to is removed, leaving only the event`() {
        val athlete = athlete(parent())

        mockMvc.delete("/api/v1/admin/athletes/${athlete.id}/permanent").andExpect {
            status { isOk() }
            jsonPath("$.outcome") { value("HARD_DELETED") }
        }

        assertFalse(athleteRepository.existsById(athlete.id!!))
        val events = athleteEventRepository.findByAthleteIdOrderByCreatedAtDesc(athlete.id!!)
        assertEquals(AthleteEventType.HARD_DELETED, events.first().type)
    }

    @Test
    fun `an athlete with enrollments is anonymized, stops matching and can't be restored`() {
        val athlete = athlete(parent(), cc = "123456789ZZ1")
        athleteRepository.saveAndFlush(athlete.apply { notes = "Boleia com o avô" })
        enroll(athlete, observations = "Tem asma")
        jdbc.update(
            "INSERT INTO athlete_measurements (id, athlete_id, kind, value, measured_on, source, created_at, updated_at) " +
                "VALUES (?, ?, 'HEIGHT', 150, CURRENT_DATE, 'COACH', now(), now())",
            UUID.randomUUID(),
            athlete.id,
        )
        val injury = UUID.randomUUID()
        jdbc.update(
            "INSERT INTO athlete_injuries (id, athlete_id, started_on, created_at, updated_at) " +
                "VALUES (?, ?, CURRENT_DATE, now(), now())",
            injury,
            athlete.id,
        )
        documentRepository.saveAndFlush(
            Document(
                entityType = EntityType.INJURY,
                entityId = injury,
                docType = DocumentType.MEDICAL_CLEARANCE,
                fileName = "alta.pdf",
                contentType = "application/pdf",
                fileSize = 10,
                s3Key = "injury/$injury/alta.pdf",
                status = DocumentStatus.ACTIVE,
            ),
        )

        mockMvc.delete("/api/v1/admin/athletes/${athlete.id}/permanent").andExpect {
            jsonPath("$.outcome") { value("ANONYMIZED") }
        }

        val erased = athleteRepository.findById(athlete.id!!).get()
        assertEquals("Atleta removido", erased.name)
        assertNull(erased.cc)
        assertNull(erased.notes)
        assertNull(submissionRepository.findByAthleteId(athlete.id!!).single().observations)
        assertEquals(LocalDate.of(2015, 1, 1), erased.birthDate)
        assertNotNull(erased.anonymizedAt)
        assertEquals(0, count("athlete_measurements", athlete.id!!))
        assertEquals(0, count("athlete_injuries", athlete.id!!))
        assertEquals(0, documentRepository.findByEntityTypeAndEntityId(EntityType.INJURY, injury).size)
        mockMvc.post("/api/v1/enrollments/athletes/match") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"name":"Outro","birthDate":"2015-06-06","cc":"123456789ZZ1"}"""
        }.andExpect { jsonPath("$.tier") { value("NONE") } }
        mockMvc.put("/api/v1/admin/athletes/${athlete.id}/restore").andExpect { status { isBadRequest() } }
        mockMvc.delete("/api/v1/admin/athletes/${athlete.id}/permanent").andExpect { status { isBadRequest() } }
    }

    @Test
    fun `the Observações of the athletes erased before go too, and only theirs`() {
        val erased = athlete(parent()).apply { anonymizedAt = Instant.now() }
        athleteRepository.saveAndFlush(erased)
        val archived = athlete(parent())
        listOf(erased, archived).forEach { enroll(it, observations = "Tem asma") }

        jdbc.execute(
            ClassPathResource("db/migration/V104__erase_observations_left_behind.sql").getContentAsString(Charsets.UTF_8),
        )

        val left = listOf(erased, archived)
            .map { submissionRepository.findByAthleteId(it.id!!).single().observations }
        assertEquals(listOf(null, "Tem asma"), left)
    }

    @Test
    fun `an erased athlete's camp sign-ups keep the birth year, and the name once invoiced`() {
        val athlete = athlete(parent())
        val invoiced = campSignUps(athlete.parent, athlete, "INVOICED")
        val cancelled = campSignUps(athlete.parent, athlete, "CANCELLED")
        val brother = campSignUps(athlete.parent, athlete = null, "INVOICED")

        mockMvc.delete("/api/v1/admin/athletes/${athlete.id}/permanent").andExpect {
            jsonPath("$.outcome") { value("ANONYMIZED") }
        }

        assertEquals(erasedSignUps(name = CHILD), read(invoiced))
        assertEquals(erasedSignUps(name = "Atleta removido"), read(cancelled))
        assertEquals(FULL_SIGN_UPS, read(brother))
    }

    @Test
    fun `a child who was never an athlete is erased with the parent who signed them up`() {
        val parent = parent()
        val invoiced = campSignUps(parent, athlete = null, "INVOICED")
        val cancelled = campSignUps(parent, athlete = null, "CANCELLED")
        val another = campSignUps(parent(), athlete = null, "INVOICED")

        mockMvc.delete("/api/v1/admin/parents/${parent.id}/permanent").andExpect {
            jsonPath("$.outcome") { value("ANONYMIZED") }
        }

        assertEquals(erasedSignUps(name = CHILD), read(invoiced))
        assertEquals(erasedSignUps(name = "Atleta removido"), read(cancelled))
        assertEquals(FULL_SIGN_UPS, read(another))
    }

    @Test
    fun `the camp sign-ups of whoever was erased before lose the same, and only theirs`() {
        val erased = athleteRepository.saveAndFlush(athlete(parent()).apply { anonymizedAt = Instant.now() })
        val archived = athlete(parent())
        val erasedParent = parentRepository.saveAndFlush(parent().apply { anonymizedAt = Instant.now() })
        val ofErased = campSignUps(erased.parent, erased, "INVOICED")
        val ofArchived = campSignUps(archived.parent, archived, "INVOICED")
        val ofErasedParent = campSignUps(erasedParent, athlete = null, "INVOICED")
        val ofArchivedParent = campSignUps(archived.parent, athlete = null, "INVOICED")
        // Signed up by a parent since erased, but an athlete still at the club.
        val athleteOfErasedParent = campSignUps(erasedParent, archived, "INVOICED")

        jdbc.execute(
            ClassPathResource("db/migration/V106__erase_camp_sign_ups_left_behind.sql")
                .getContentAsString(Charsets.UTF_8),
        )

        listOf(ofErased, ofErasedParent).forEach { assertEquals(erasedSignUps(name = CHILD), read(it)) }
        listOf(ofArchived, ofArchivedParent, athleteOfErasedParent).forEach { assertEquals(FULL_SIGN_UPS, read(it)) }
    }

    @Test
    fun `deleting a parent with invoices anonymizes it and its athletes, invoices untouched`() {
        val parent = parent()
        val athlete = athlete(parent)
        val enrollment = enroll(athlete)
        val invoice = invoiceRepository.saveAndFlush(
            Invoice(
                parent = parent,
                referenceMonth = YearMonth.now().toString(),
                grossAmount = BigDecimal("30.00"),
                netAmount = BigDecimal("30.00"),
                status = InvoiceStatus.PAID,
            ).apply {
                lineItems.add(
                    InvoiceLineItem(
                        invoice = this,
                        enrollment = enrollment,
                        description = "Mensalidade ${athlete.name}",
                        amount = BigDecimal("30.00"),
                        type = LineItemType.MONTHLY_FEE,
                    ),
                )
            },
        )

        // An attached fatura is a tax document, so it outlives the anonymized parent with its invoice.
        val fatura = documentRepository.saveAndFlush(
            Document(
                entityType = EntityType.INVOICE,
                entityId = invoice.id!!,
                docType = DocumentType.INVOICE_DOCUMENT,
                fileName = "fatura.pdf",
                contentType = "application/pdf",
                s3Key = "documents/INVOICE/${invoice.id}/INVOICE_DOCUMENT/fatura.pdf",
                status = DocumentStatus.ACTIVE,
            ),
        )

        mockMvc.delete("/api/v1/admin/parents/${parent.id}/permanent").andExpect {
            status { isOk() }
            jsonPath("$.outcome") { value("ANONYMIZED") }
        }

        assertTrue(documentRepository.existsById(fatura.id!!))
        verify(storageService, never()).deleteObject(fatura.s3Key)
        val erased = parentRepository.findByIdIncludingDeleted(parent.id!!).get()
        assertEquals("EE removido", erased.name)
        assertTrue(erased.email.endsWith("@anonimizado.invalid"))
        assertNotNull(erased.anonymizedAt)
        assertNotNull(athleteRepository.findById(athlete.id!!).get().anonymizedAt)
        val description = jdbc.queryForObject(
            "SELECT description FROM invoice_line_items WHERE invoice_id = ?",
            String::class.java,
            invoice.id,
        )
        assertEquals("Mensalidade ${athlete.name}", description)
        mockMvc.put("/api/v1/admin/parents/${parent.id}/restore").andExpect { status { isBadRequest() } }
    }

    @Test
    fun `an erasure is logged by id, so it can be repeated on a restored copy`() {
        val parent = parent()
        val athlete = athlete(parent)
        val logger = LoggerFactory.getLogger(PermanentDeletionService::class.java) as Logger
        val lines = ListAppender<ILoggingEvent>().apply { start() }.also { logger.addAppender(it) }

        mockMvc.delete("/api/v1/admin/parents/${parent.id}/permanent").andExpect { status { isOk() } }
        logger.detachAppender(lines)

        assertEquals(
            listOf("PERSON_ERASED athlete ${athlete.id}", "PERSON_ERASED parent ${parent.id}"),
            lines.list.map { it.formattedMessage },
        )
    }

    @Test
    fun `a parent and athletes nothing refers to are removed`() {
        val parent = parent()
        val athlete = athlete(parent)
        jdbc.update(
            "INSERT INTO whats_new_reads (account, portal, last_entry) VALUES (?, 'PARENT', 3)",
            parent.id.toString(),
        )

        mockMvc.delete("/api/v1/admin/parents/${parent.id}/permanent").andExpect {
            jsonPath("$.outcome") { value("HARD_DELETED") }
        }

        assertFalse(parentRepository.existsById(parent.id!!))
        assertFalse(athleteRepository.existsById(athlete.id!!))
        val reads = jdbc.queryForObject(
            "SELECT count(*) FROM whats_new_reads WHERE account = ?",
            Int::class.java,
            parent.id.toString(),
        )
        assertEquals(0, reads)
    }

    @Test
    fun `refused while archived athletes are not, or a purchase is pending`() {
        val parent = parent()
        athlete(parent, archived = false)
        mockMvc.delete("/api/v1/admin/parents/${parent.id}/permanent").andExpect { status { isBadRequest() } }

        val other = parent()
        athlete(other)
        equipmentOrderRepository.saveAndFlush(
            EquipmentOrder(parent = other, recipientName = "Kit", totalAmount = BigDecimal.TEN, billingMonth = "2026-10"),
        )
        mockMvc.delete("/api/v1/admin/parents/${other.id}/permanent").andExpect { status { isConflict() } }
    }

    @Test
    fun `the reasons typed about an erased athlete's money go, and nobody else's`() {
        val parent = parent()
        val athlete = athlete(parent)
        val erased = typedReasons(parent, athlete)
        val brother = typedReasons(parent, athlete(parent))
        val ofParent = parentReasons(parent)

        mockMvc.delete("/api/v1/admin/athletes/${athlete.id}/permanent").andExpect {
            jsonPath("$.outcome") { value("ANONYMIZED") }
        }

        assertEquals(ERASED_REASONS, read(erased))
        assertEquals(TYPED_REASONS, read(brother))
        assertEquals(TYPED_PARENT_REASONS, read(ofParent))
    }

    @Test
    fun `erasing a parent clears the reasons typed about them and their athletes, and nobody else's`() {
        val parent = parent()
        val ofChild = typedReasons(parent, athlete(parent))
        val ofParent = parentReasons(parent)
        val otherParent = parent()
        val ofOtherChild = typedReasons(otherParent, athlete(otherParent))
        val ofOtherParent = parentReasons(otherParent)

        mockMvc.delete("/api/v1/admin/parents/${parent.id}/permanent").andExpect {
            jsonPath("$.outcome") { value("ANONYMIZED") }
        }

        assertEquals(ERASED_REASONS, read(ofChild))
        assertEquals(ERASED_PARENT_REASONS, read(ofParent))
        assertEquals(TYPED_REASONS, read(ofOtherChild))
        assertEquals(TYPED_PARENT_REASONS, read(ofOtherParent))
    }

    @Test
    fun `what was written down at an erased athlete's trainings goes, attendance and effort stay`() {
        val parent = parent()
        val athlete = athlete(parent).also { enroll(it) }
        val brother = athlete(parent).also { enroll(it) }
        val training = training()
        val erased = attend(training, athlete)
        val kept = attend(training, brother)

        mockMvc.delete("/api/v1/admin/athletes/${athlete.id}/permanent").andExpect {
            jsonPath("$.outcome") { value("ANONYMIZED") }
        }

        assertEquals(ERASED_ATTENDANCE, attendance(erased))
        assertEquals(FULL_ATTENDANCE, attendance(kept))
    }

    @Test
    fun `what was typed about whoever was erased before goes too, and only theirs`() {
        val erased = athleteRepository.saveAndFlush(athlete(parent()).apply { anonymizedAt = Instant.now() })
        val archived = athlete(parent())
        val erasedParent = parentRepository.saveAndFlush(parent().apply { anonymizedAt = Instant.now() })
        val archivedParent = parent()
        val training = training()
        val ofErased = typedReasons(erased.parent, erased) to attend(training, erased)
        val ofArchived = typedReasons(archived.parent, archived) to attend(training, archived)
        val ofErasedParent = parentReasons(erasedParent)
        val ofArchivedParent = parentReasons(archivedParent)

        jdbc.execute(
            ClassPathResource("db/migration/V107__erase_typed_reasons_left_behind.sql")
                .getContentAsString(Charsets.UTF_8),
        )

        assertEquals(ERASED_REASONS, read(ofErased.first))
        assertEquals(ERASED_ATTENDANCE, attendance(ofErased.second))
        assertEquals(ERASED_PARENT_REASONS, read(ofErasedParent))
        assertEquals(TYPED_REASONS, read(ofArchived.first))
        assertEquals(FULL_ATTENDANCE, attendance(ofArchived.second))
        assertEquals(TYPED_PARENT_REASONS, read(ofArchivedParent))
    }

    /** One sign-up for Colónias and one for Férias Desportivas, with everything they hold about the child. */
    private fun campSignUps(parent: Parent, athlete: Athlete?, status: String): Pair<UUID, UUID> {
        val stamp = System.nanoTime()
        val colonias = coloniasEditionRepository.saveAndFlush(
            ColoniasEdition(
                name = "Verão $stamp",
                startDate = LocalDate.of(2026, 7, 1),
                endDate = LocalDate.of(2026, 7, 15),
                season = "2025/2026",
                price = BigDecimal("100.00"),
            ),
        )
        val ferias = feriasEditionRepository.saveAndFlush(
            FeriasDesportivasEdition(
                name = "Páscoa $stamp",
                type = FeriasDesportivasType.EASTER,
                startDate = LocalDate.of(2026, 3, 30),
                endDate = LocalDate.of(2026, 4, 3),
                // A season has one edition of each type.
                season = "T${stamp % 1_000_000_000}",
            ),
        )
        val inColonias = coloniasEnrollmentRepository.saveAndFlush(
            ColoniasEnrollment(
                edition = colonias,
                athlete = athlete,
                parent = parent,
                childName = CHILD,
                childBirthDate = LocalDate.of(2015, 6, 6),
                schoolYear = "ANO_4",
                amount = BigDecimal("100.00"),
                billingMonth = "2026-07",
                status = ColoniasEnrollmentStatus.valueOf(status),
                observations = "Tem asma",
            ),
        )
        val inFerias = feriasEnrollmentRepository.saveAndFlush(
            FeriasDesportivasEnrollment(
                edition = ferias,
                athlete = athlete,
                parent = parent,
                childName = CHILD,
                childBirthDate = LocalDate.of(2015, 6, 6),
                childNif = "123456789",
                totalAmount = BigDecimal("60.00"),
                billingMonth = "2026-04",
                status = FeriasDesportivasEnrollmentStatus.valueOf(status),
                observations = "Alergia a amendoins",
            ),
        )
        return inColonias.id!! to inFerias.id!!
    }

    /** What a pair of [campSignUps] says about the child, straight from the database. */
    private fun read(signUps: Pair<UUID, UUID>): List<Map<String, Any?>> = listOf(
        jdbc.queryForMap(
            "SELECT child_name, child_birth_date::text AS born, school_year, observations " +
                "FROM colonias_enrollments WHERE id = ?",
            signUps.first,
        ),
        jdbc.queryForMap(
            "SELECT child_name, child_birth_date::text AS born, child_nif, observations " +
                "FROM ferias_desportivas_enrollments WHERE id = ?",
            signUps.second,
        ),
    )

    private fun erasedSignUps(name: String): List<Map<String, Any?>> = listOf(
        mapOf("child_name" to name, "born" to "2015-01-01", "school_year" to null, "observations" to null),
        mapOf("child_name" to name, "born" to "2015-01-01", "child_nif" to null, "observations" to null),
    )

    private companion object {
        const val CHILD = "Martim Faria"
        val TYPED_REASONS = listOf("Lesão no joelho", "Lesão no joelho", "Pai desempregado", "Família em dificuldades")
        val ERASED_REASONS = listOf("Removido", "Removido", null, null)
        val TYPED_PARENT_REASONS = listOf("Lesão no joelho", "Mãe hospitalizada", "Família em dificuldades")
        val ERASED_PARENT_REASONS = listOf("Removido", "Removido", null)
        val FULL_ATTENDANCE = mapOf<String, Any?>(
            "status" to "JUSTIFIED",
            "rpe" to 5,
            "absence_reason" to "ILLNESS",
            "note" to "Gripe",
            "sleep" to 2,
            "fatigue" to 3,
            "stress" to 4,
            "soreness" to 5,
        )
        val ERASED_ATTENDANCE = FULL_ATTENDANCE +
            listOf("absence_reason", "note", "sleep", "fatigue", "stress", "soreness").associateWith { null }
        val FULL_SIGN_UPS = listOf(
            mapOf(
                "child_name" to CHILD,
                "born" to "2015-06-06",
                "school_year" to "ANO_4",
                "observations" to "Tem asma",
            ),
            mapOf(
                "child_name" to CHILD,
                "born" to "2015-06-06",
                "child_nif" to "123456789",
                "observations" to "Alergia a amendoins",
            ),
        )
    }

    /**
     * What an admin types about one athlete's money: suspensions of all fees and of one activity's, a fixed fee and
     * a changed kit price.
     */
    private fun typedReasons(parent: Parent, athlete: Athlete): AthleteReasons {
        val enrollment = enroll(athlete)
        enrollment.feeOverrideNote = "Pai desempregado"
        enrollmentRepository.saveAndFlush(enrollment)
        return AthleteReasons(
            suspension = suspension("athlete_id", athlete.id!!),
            activitySuspension = suspension("enrollment_id", enrollment.id!!),
            enrollment = enrollment.id!!,
            order = order(parent, athlete),
        )
    }

    /** The same about a parent: a suspension, an account credit and a changed price on their own order. */
    private fun parentReasons(parent: Parent): ParentReasons {
        val credit = UUID.randomUUID()
        jdbc.update(
            "INSERT INTO parent_credits (id, parent_id, amount, remaining, reason, created_at) " +
                "VALUES (?, ?, 10, 10, 'Mãe hospitalizada', now())",
            credit,
            parent.id,
        )
        return ParentReasons(suspension("parent_id", parent.id!!), credit, order(parent, athlete = null))
    }

    private fun suspension(target: String, id: UUID): UUID {
        val suspension = UUID.randomUUID()
        jdbc.update(
            "INSERT INTO fee_suspensions (id, $target, start_date, reason, created_at) " +
                "VALUES (?, ?, CURRENT_DATE, 'Lesão no joelho', now())",
            suspension,
            id,
        )
        return suspension
    }

    private fun order(parent: Parent, athlete: Athlete?): UUID = equipmentOrderRepository.saveAndFlush(
        EquipmentOrder(
            parent = parent,
            athlete = athlete,
            totalAmount = BigDecimal.TEN,
            billingMonth = "2026-10",
            status = EquipmentOrderStatus.COMPLETED,
            paymentStatus = PaymentStatus.INVOICED,
            overrideReason = "Família em dificuldades",
        ),
    ).id!!

    private fun read(reasons: AthleteReasons): List<String?> = listOf(
        text("fee_suspensions", "reason", reasons.suspension),
        text("fee_suspensions", "reason", reasons.activitySuspension),
        text("enrollments", "fee_override_note", reasons.enrollment),
        text("equipment_orders", "override_reason", reasons.order),
    )

    private fun read(reasons: ParentReasons): List<String?> = listOf(
        text("fee_suspensions", "reason", reasons.suspension),
        text("parent_credits", "reason", reasons.credit),
        text("equipment_orders", "override_reason", reasons.order),
    )

    private fun text(table: String, column: String, id: UUID): String? =
        jdbc.queryForObject("SELECT $column::text FROM $table WHERE id = ?", String::class.java, id)

    private class AthleteReasons(
        val suspension: UUID,
        val activitySuspension: UUID,
        val enrollment: UUID,
        val order: UUID,
    )

    private class ParentReasons(val suspension: UUID, val credit: UUID, val order: UUID)

    private fun training(): UUID {
        val activity = activityRepository.saveAndFlush(
            Activity(sport = "Futsal", level = "L${System.nanoTime()}", season = "2025/2026", price = BigDecimal.TEN, location = "Pav"),
        )
        val team = UUID.randomUUID()
        jdbc.update(
            "INSERT INTO teams (id, name, activity_id, created_at, updated_at) VALUES (?, ?, ?, now(), now())",
            team,
            "Sub-11 ${System.nanoTime()}",
            activity.id,
        )
        val training = UUID.randomUUID()
        jdbc.update(
            "INSERT INTO team_events (id, team_id, type, starts_at, ends_at, created_at, updated_at) " +
                "VALUES (?, ?, 'TRAINING', now(), now() + interval '1 hour', now(), now())",
            training,
            team,
        )
        return training
    }

    /** A missed training with everything that can be written down about it. */
    private fun attend(training: UUID, athlete: Athlete): UUID {
        val row = UUID.randomUUID()
        jdbc.update(
            "INSERT INTO session_attendance (id, event_id, athlete_id, status, absence_reason, note, rpe, " +
                "sleep, fatigue, stress, soreness, created_at, updated_at) " +
                "VALUES (?, ?, ?, 'JUSTIFIED', 'ILLNESS', 'Gripe', 5, 2, 3, 4, 5, now(), now())",
            row,
            training,
            athlete.id,
        )
        return row
    }

    private fun attendance(row: UUID): Map<String, Any?> = jdbc.queryForMap(
        "SELECT status, rpe::int, absence_reason, note, sleep::int, fatigue::int, stress::int, soreness::int " +
            "FROM session_attendance WHERE id = ?",
        row,
    )

    private fun count(table: String, athleteId: UUID): Int =
        jdbc.queryForObject("SELECT count(*) FROM $table WHERE athlete_id = ?", Int::class.java, athleteId)!!

    /** Archived parents only, unless the test says otherwise (they follow their archived athletes). */
    private fun parent(): Parent = parentRepository.saveAndFlush(
        Parent(name = "EE", email = "erase-${System.nanoTime()}@test.com", relation = ParentRelation.MAE)
            .apply { deletedAt = Instant.now() },
    )

    private fun athlete(parent: Parent, archived: Boolean = true, cc: String? = null): Athlete {
        if (!archived) {
            parent.deletedAt = null
            parentRepository.saveAndFlush(parent)
        }
        return athleteRepository.saveAndFlush(
            Athlete(
                name = "Apagar ${System.nanoTime()}",
                birthDate = LocalDate.of(2015, 6, 6),
                gender = Gender.F,
                parent = parent,
                cc = cc,
            ).apply { if (archived) deletedAt = Instant.now() },
        )
    }

    private fun enroll(athlete: Athlete, observations: String? = null): Enrollment {
        val activity = activityRepository.saveAndFlush(
            Activity(sport = "Futsal", level = "L${System.nanoTime()}", season = "2025/2026", price = BigDecimal.TEN, location = "Pav"),
        )
        val submission = submissionRepository.saveAndFlush(
            EnrollmentSubmission(
                athlete = athlete,
                parent = athlete.parent,
                season = "2025/2026",
                consentCancel = true,
                consentData = true,
                observations = observations,
            ),
        )
        return enrollmentRepository.saveAndFlush(
            Enrollment(submission = submission, athlete = athlete, activity = activity, status = EnrollmentStatus.CANCELLED),
        )
    }
}
