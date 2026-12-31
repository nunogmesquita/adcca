package pt.adcca.service

import java.math.BigDecimal
import java.time.Clock
import java.time.LocalDate
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.Mockito.mock
import org.mockito.Spy
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.TestClock
import pt.adcca.controller.dto.toAdminResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Coach
import pt.adcca.model.CoachKind
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.ScheduleSlot
import pt.adcca.model.enums.Weekday
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.RosterKey
import pt.adcca.repository.SeasonRepository

@ExtendWith(MockitoExtension::class)
class ActivityServiceTest {

    @Mock
    private lateinit var deletionImpact: ActivityDeletionImpactService

    private val noHistory = DeletionImpact(0, 0, 0, 0, 0)

    @Spy
    private var clock: Clock = TestClock()

    @InjectMocks
    private lateinit var activityService: ActivityService

    @Mock
    private lateinit var activityRepository: ActivityRepository

    @Mock
    private lateinit var enrollmentRepository: EnrollmentRepository

    @Mock
    private lateinit var invoiceLineItemRepository: pt.adcca.repository.InvoiceLineItemRepository

    @Mock
    private lateinit var feeSuspensionRepository: pt.adcca.repository.FeeSuspensionRepository

    @Mock
    private lateinit var seasonRepository: SeasonRepository

    @Mock
    private lateinit var feeSuspensionService: FeeSuspensionService

    @Mock
    private lateinit var automaticTrainings: AutomaticTrainingsService

    @Mock
    private lateinit var coachRepository: CoachRepository

    @Mock
    private lateinit var kitGroupRepository: pt.adcca.repository.EquipmentKitGroupRepository

    @Mock
    private lateinit var teamService: TeamService

    @Mock
    private lateinit var waitlistPromotionService: WaitlistPromotionService

    private fun createActivity(id: UUID, sport: String, levelName: String): Activity {
        val activity = Activity(
            sport = sport,
            level = levelName,
            season = "2026/2027",
            price = BigDecimal("27.00"),
            location = "Pavilhão",
            birthYears = (2005..2020).toList(),
        )
        activity.id = id
        return activity
    }

    @Test
    fun `Should assign the chosen kit when creating an activity, and none by default`() {
        val kit = pt.adcca.model.EquipmentKitGroup("Futsal", BigDecimal("40.00"))
        whenever(kitGroupRepository.findById("Futsal")).thenReturn(Optional.of(kit))
        whenever(activityRepository.save(any<Activity>())).thenAnswer { (it.arguments[0] as Activity).also { a -> a.id = UUID.randomUUID() } }

        fun create(kitName: String?) = activityService.createActivity(
            season = "2026/2027", sport = "Futsal", level = "PETIZES", schedule = emptyList(), coachId = null,
            price = BigDecimal("27.00"), location = "Pavilhão", program = "Regular", birthYears = listOf(2017),
            schoolYears = emptyList(), startDate = null, note = null, insuranceFee = null, annualEnrollmentFee = null,
            extras = ActivityExtras(kitName = kitName),
        )

        assertEquals(kit, create("Futsal").kit)
        assertEquals(null, create(null).kit)
    }

    @Test
    fun `Should reject an unknown kit`() {
        whenever(kitGroupRepository.findById("Fantasma")).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            activityService.createActivity(
                season = "2026/2027", sport = "Futsal", level = "PETIZES", schedule = emptyList(), coachId = null,
                price = BigDecimal("27.00"), location = "Pavilhão", program = "Regular", birthYears = listOf(2017),
                schoolYears = emptyList(), startDate = null, note = null, insuranceFee = null, annualEnrollmentFee = null,
                extras = ActivityExtras(kitName = "Fantasma"),
            )
        }
    }

    @Test
    fun `Should remove the kit of an activity when updated without one`() {
        val id = UUID.randomUUID()
        val activity = createActivity(id, "Futsal", "PETIZES").also {
            it.kit = pt.adcca.model.EquipmentKitGroup("Futsal", BigDecimal("40.00"))
        }
        whenever(activityRepository.findByIdWithLevel(id)).thenReturn(activity)
        whenever(activityRepository.save(any<Activity>())).thenAnswer { it.arguments[0] }

        val result = activityService.updateActivity(
            id = id, level = "PETIZES", schedule = emptyList(), coachId = null, price = BigDecimal("27.00"),
            location = "Pavilhão", program = "Regular", birthYears = listOf(2017), schoolYears = emptyList(),
            startDate = null, note = null, insuranceFee = null, annualEnrollmentFee = null,
        )

        assertEquals(null, result.kit)
    }

    @Test
    fun `Should return activities by season`() {
        // Given
        val activities = listOf(
            createActivity(UUID.randomUUID(), "Futsal", "Petizes"),
            createActivity(UUID.randomUUID(), "Voleibol", "Minis A"),
        )
        whenever(activityRepository.findBySeason("2026/2027")).thenReturn(activities)

        // When
        val result = activityService.getActivitiesBySeason("2026/2027")

        // Then
        assertEquals(2, result.size)
    }

    @Test
    fun `Should return empty list for unknown season`() {
        // Given
        whenever(activityRepository.findBySeason("2030/2031")).thenReturn(emptyList())

        // When
        val result = activityService.getActivitiesBySeason("2030/2031")

        // Then
        assertEquals(0, result.size)
    }

    @Test
    fun `Should return activity by ID`() {
        // Given
        val id = UUID.randomUUID()
        val activity = createActivity(id, "Futsal", "Petizes")
        whenever(activityRepository.findByIdWithLevel(id)).thenReturn(activity)

        // When
        val result = activityService.getActivityById(id)

        // Then
        assertEquals("Futsal", result.sport)
    }

    @Test
    fun `Should create activity with insurance and annual enrollment fees`() {
        // Given
        val level = "PETIZES"

        whenever(activityRepository.save(any<Activity>())).thenAnswer { invocation ->
            (invocation.arguments[0] as Activity).also { it.id = UUID.randomUUID() }
        }

        // When
        val result = activityService.createActivity(
            season = "2026/2027",
            sport = "Futsal",
            level = level,
            schedule = emptyList(),
            coachId = null,
            price = BigDecimal("30.00"),
            location = "Pavilhão",
            program = "Regular",
            birthYears = listOf(2017, 2018),
            schoolYears = listOf("ANO_4"),
            startDate = null,
            note = null,
            insuranceFee = BigDecimal("25.00"),
            annualEnrollmentFee = BigDecimal("40.00"),
        )

        // Then
        assertEquals(BigDecimal("25.00"), result.insuranceFee)
        assertEquals(BigDecimal("40.00"), result.annualEnrollmentFee)
    }

    @Test
    fun `Should create activity without insurance and annual enrollment fees`() {
        // Given
        val level = "PETIZES"

        whenever(activityRepository.save(any<Activity>())).thenAnswer { invocation ->
            (invocation.arguments[0] as Activity).also { it.id = UUID.randomUUID() }
        }

        // When
        val result = activityService.createActivity(
            season = "2026/2027",
            sport = "Futsal",
            level = level,
            schedule = emptyList(),
            coachId = null,
            price = BigDecimal("30.00"),
            location = "Pavilhão",
            program = "Regular",
            birthYears = listOf(2017, 2018),
            schoolYears = listOf("ANO_4"),
            startDate = null,
            note = null,
            insuranceFee = null,
            annualEnrollmentFee = null,
        )

        // Then
        assertEquals(null, result.insuranceFee)
        assertEquals(null, result.annualEnrollmentFee)
    }

    @Test
    fun `Should update activity with insurance and annual enrollment fees`() {
        // Given
        val id = UUID.randomUUID()
        val level = "PETIZES"
        val activity = Activity(
            sport = "Futsal",
            level = level,
            season = "2026/2027",
            price = BigDecimal("27.00"),
            location = "Pavilhão",
            birthYears = (2005..2020).toList(),
        )
        activity.id = id

        whenever(activityRepository.findByIdWithLevel(id)).thenReturn(activity)
        whenever(activityRepository.save(any<Activity>())).thenAnswer { it.arguments[0] }

        // When
        val result = activityService.updateActivity(
            id = id,
            level = level,
            schedule = emptyList(),
            coachId = null,
            price = BigDecimal("30.00"),
            location = "Pavilhão",
            program = "Regular",
            birthYears = listOf(2017),
            schoolYears = emptyList(),
            startDate = null,
            note = null,
            insuranceFee = BigDecimal("15.50"),
            annualEnrollmentFee = BigDecimal("35.00"),
        )

        // Then
        assertEquals(BigDecimal("15.50"), result.insuranceFee)
        assertEquals(BigDecimal("35.00"), result.annualEnrollmentFee)
    }

    @Test
    fun `updateActivity keeps sport and season immutable while updating level and start date`() {
        val id = UUID.randomUUID()
        val activity = Activity(
            sport = "Futsal",
            level = "PETIZES",
            season = "2026/2027",
            price = BigDecimal("27.00"),
            location = "Pavilhão",
            birthYears = (2005..2020).toList(),
        )
        activity.id = id

        whenever(activityRepository.findByIdWithLevel(id)).thenReturn(activity)
        whenever(activityRepository.save(any<Activity>())).thenAnswer { it.arguments[0] }

        val newStart = LocalDate.of(2026, 9, 15)
        val result = activityService.updateActivity(
            id = id,
            level = "INFANTIS",
            schedule = emptyList(),
            coachId = null,
            price = BigDecimal("30.00"),
            location = "Pavilhão",
            program = "Regular",
            birthYears = listOf(2015),
            schoolYears = emptyList(),
            startDate = newStart,
            note = null,
            insuranceFee = null,
            annualEnrollmentFee = null,
        )

        // Editable fields changed...
        assertEquals("INFANTIS", result.level)
        assertEquals(newStart, result.startDate)
        // ...but sport and season are fixed at creation (updateActivity takes no such params).
        assertEquals("Futsal", result.sport)
        assertEquals("2026/2027", result.season)
    }

    @Test
    fun `Should create activity with capacity and waitlist settings`() {
        whenever(activityRepository.save(any<Activity>())).thenAnswer { invocation ->
            (invocation.arguments[0] as Activity).also { it.id = UUID.randomUUID() }
        }

        val result = activityService.createActivity(
            season = "2026/2027",
            sport = "Futsal",
            level = "PETIZES",
            schedule = emptyList(),
            coachId = null,
            price = BigDecimal("30.00"),
            location = "Pavilhão",
            program = "Regular",
            birthYears = emptyList(),
            schoolYears = emptyList(),
            startDate = null,
            note = null,
            insuranceFee = null,
            annualEnrollmentFee = null,
            extras = ActivityExtras(maxAthletes = 12, waitlistEnabled = true),
        )

        assertEquals(12, result.maxAthletes)
        assertEquals(true, result.waitlistEnabled)
    }

    @Test
    fun `Should promote from waitlist when max athletes is increased`() {
        val id = UUID.randomUUID()
        val activity = Activity(
            sport = "Futsal",
            level = "PETIZES",
            season = "2026/2027",
            price = BigDecimal("27.00"),
            location = "Pavilhão",
            birthYears = (2005..2020).toList(),
            maxAthletes = 10,
            waitlistEnabled = true,
        ).also { it.id = id }
        whenever(activityRepository.findByIdWithLevel(id)).thenReturn(activity)
        whenever(activityRepository.save(any<Activity>())).thenAnswer { it.arguments[0] }

        activityService.updateActivity(
            id = id,
            level = "PETIZES",
            schedule = emptyList(),
            coachId = null,
            price = BigDecimal("27.00"),
            location = "Pavilhão",
            program = "Regular",
            birthYears = emptyList(),
            schoolYears = emptyList(),
            startDate = null,
            note = null,
            insuranceFee = null,
            annualEnrollmentFee = null,
            extras = ActivityExtras(maxAthletes = 15, waitlistEnabled = true),
        )

        verify(waitlistPromotionService).promoteForActivity(id)
    }

    @Test
    fun `Should NOT promote when max athletes is lowered`() {
        val id = UUID.randomUUID()
        val activity = Activity(
            sport = "Futsal",
            level = "PETIZES",
            season = "2026/2027",
            price = BigDecimal("27.00"),
            location = "Pavilhão",
            birthYears = (2005..2020).toList(),
            maxAthletes = 10,
            waitlistEnabled = true,
        ).also { it.id = id }
        whenever(activityRepository.findByIdWithLevel(id)).thenReturn(activity)
        whenever(activityRepository.save(any<Activity>())).thenAnswer { it.arguments[0] }

        activityService.updateActivity(
            id = id,
            level = "PETIZES",
            schedule = emptyList(),
            coachId = null,
            price = BigDecimal("27.00"),
            location = "Pavilhão",
            program = "Regular",
            birthYears = emptyList(),
            schoolYears = emptyList(),
            startDate = null,
            note = null,
            insuranceFee = null,
            annualEnrollmentFee = null,
            extras = ActivityExtras(maxAthletes = 5, waitlistEnabled = true),
        )

        verify(waitlistPromotionService, org.mockito.kotlin.never()).promoteForActivity(any())
    }

    @Test
    fun `Should throw NotFoundException for unknown activity ID`() {
        // Given
        val id = UUID.randomUUID()
        whenever(activityRepository.findByIdWithLevel(id)).thenReturn(null)

        // When / Then
        assertThrows(NotFoundException::class.java) {
            activityService.getActivityById(id)
        }
    }

    @Test
    fun `Should keep the coach when the activity is updated with the same coach id`() {
        // Given
        val coach = Coach(name = "Rui Costa", sports = listOf("Futsal"))
        coach.id = UUID.randomUUID()
        val id = UUID.randomUUID()
        val activity = Activity(
            sport = "Futsal",
            level = "PETIZES",
            season = "2026/2027",
            price = BigDecimal("27.00"),
            location = "Pavilhão",
            birthYears = (2005..2020).toList(),
        )
        activity.id = id
        activity.coach = coach
        whenever(activityRepository.findByIdWithLevel(id)).thenReturn(activity)
        whenever(activityRepository.save(any<Activity>())).thenAnswer { it.arguments[0] }
        whenever(coachRepository.findById(coach.id!!)).thenReturn(Optional.of(coach))

        // When
        val result = activityService.updateActivity(
            id = id,
            level = "PETIZES",
            schedule = emptyList(),
            coachId = coach.id,
            price = BigDecimal("27.00"),
            location = "Pavilhão",
            program = "Regular",
            birthYears = listOf(2017),
            schoolYears = emptyList(),
            startDate = null,
            note = null,
            insuranceFee = null,
            annualEnrollmentFee = null,
        )

        // Then
        assertEquals(coach, result.coach)
        assertEquals(coach.id.toString(), result.toAdminResponse().coachId)
    }

    @Test
    fun `Should throw NotFoundException when the coach id is unknown on update`() {
        // Given
        val id = UUID.randomUUID()
        val unknownCoach = UUID.randomUUID()
        val activity = Activity(
            sport = "Futsal",
            level = "PETIZES",
            season = "2026/2027",
            price = BigDecimal("27.00"),
            location = "Pavilhão",
            birthYears = (2005..2020).toList(),
        )
        activity.id = id
        whenever(activityRepository.findByIdWithLevel(id)).thenReturn(activity)
        whenever(coachRepository.findById(unknownCoach)).thenReturn(Optional.empty())

        // When / Then
        assertThrows(NotFoundException::class.java) {
            activityService.updateActivity(
                id = id,
                level = "PETIZES",
                schedule = emptyList(),
                coachId = unknownCoach,
                price = BigDecimal("27.00"),
                location = "Pavilhão",
                program = "Regular",
                birthYears = listOf(2017),
                schoolYears = emptyList(),
                startDate = null,
                note = null,
                insuranceFee = null,
                annualEnrollmentFee = null,
            )
        }
    }

    @Test
    fun `Should reject birth years before 2000, in the future or repeated`() {
        val id = UUID.randomUUID()
        val activity = Activity(
            sport = "Futsal",
            level = "PETIZES",
            season = "2026/2027",
            price = BigDecimal("27.00"),
            location = "Pavilhão",
            birthYears = (2005..2020).toList(),
        )
        activity.id = id
        whenever(activityRepository.findByIdWithLevel(id)).thenReturn(activity)

        listOf(listOf(1999), listOf(TestClock.TODAY.year + 1), listOf(2010, 2010)).forEach { years ->
            assertThrows(BadRequestException::class.java) {
                activityService.updateActivity(
                    id = id,
                    level = "PETIZES",
                    schedule = emptyList(),
                    coachId = null,
                    price = BigDecimal("27.00"),
                    location = "Pavilhão",
                    program = "Regular",
                    birthYears = years,
                    schoolYears = emptyList(),
                    startDate = null,
                    note = null,
                    insuranceFee = null,
                    annualEnrollmentFee = null,
                )
            }
        }
    }

    @Test
    fun `Should reject a schedule slot that does not end after it starts`() {
        val id = UUID.randomUUID()
        val activity = Activity(
            sport = "Futsal",
            level = "PETIZES",
            season = "2026/2027",
            price = BigDecimal("27.00"),
            location = "Pavilhão",
            birthYears = (2005..2020).toList(),
        )
        activity.id = id
        whenever(activityRepository.findByIdWithLevel(id)).thenReturn(activity)

        assertThrows(BadRequestException::class.java) {
            activityService.updateActivity(
                id = id,
                level = "PETIZES",
                schedule = listOf(ScheduleSlot(Weekday.MONDAY, "18:00", "18:00")),
                coachId = null,
                price = BigDecimal("27.00"),
                location = "Pavilhão",
                program = "Regular",
                birthYears = listOf(2017),
                schoolYears = emptyList(),
                startDate = null,
                note = null,
                insuranceFee = null,
                annualEnrollmentFee = null,
            )
        }
    }

    private fun updateWithCoach(activity: Activity, coachId: UUID) = activityService.updateActivity(
        id = activity.id!!,
        level = "PETIZES",
        schedule = emptyList(),
        coachId = coachId,
        price = BigDecimal("27.00"),
        location = "Pavilhão",
        program = "Regular",
        birthYears = listOf(2017),
        schoolYears = emptyList(),
        startDate = null,
        note = null,
        insuranceFee = null,
        annualEnrollmentFee = null,
    )

    private fun futsalActivity(saves: Boolean = false): Activity {
        val activity = Activity(
            sport = "Futsal",
            level = "PETIZES",
            season = "2026/2027",
            price = BigDecimal("27.00"),
            location = "Pavilhão",
            birthYears = (2005..2020).toList(),
        )
        activity.id = UUID.randomUUID()
        whenever(activityRepository.findByIdWithLevel(activity.id!!)).thenReturn(activity)
        if (saves) whenever(activityRepository.save(any<Activity>())).thenAnswer { it.arguments[0] }
        return activity
    }

    private fun coachWith(sports: List<String>, active: Boolean = true, kind: CoachKind = CoachKind.COACH): Coach {
        val coach = Coach(name = "Ana Dias", kind = kind, sports = sports, active = active)
        coach.id = UUID.randomUUID()
        whenever(coachRepository.findById(coach.id!!)).thenReturn(Optional.of(coach))
        return coach
    }

    @Test
    fun `Should reject a coach that is inactive, staff or lacks the sport`() {
        val activity = futsalActivity()

        listOf(
            coachWith(listOf("Voleibol")),
            coachWith(listOf("Futsal"), active = false),
            coachWith(listOf("Futsal"), kind = CoachKind.STAFF),
        ).forEach { coach ->
            assertThrows(BadRequestException::class.java) { updateWithCoach(activity, coach.id!!) }
        }
    }

    @Test
    fun `Should accept an eligible coach`() {
        val activity = futsalActivity(saves = true)
        val coach = coachWith(listOf("Futsal", "Voleibol"))

        assertEquals(coach, updateWithCoach(activity, coach.id!!).coach)
    }

    @Test
    fun `Should keep the assigned coach even when they no longer qualify`() {
        val activity = futsalActivity(saves = true)
        val coach = coachWith(listOf("Voleibol"))
        activity.coach = coach

        assertEquals(coach, updateWithCoach(activity, coach.id!!).coach)
    }

    @Test
    fun `Should reject an activity identical to another one in sport, level, location and schedule`() {
        val slots = listOf(ScheduleSlot(Weekday.MONDAY, "17:00", "18:00"), ScheduleSlot(Weekday.WEDNESDAY, "17:00", "18:00"))
        val existing = Activity(
            sport = "Futsal",
            level = "PETIZES",
            season = "2026/2027",
            schedule = slots,
            price = BigDecimal("27.00"),
            location = "Pavilhão",
            birthYears = (2005..2020).toList(),
        )
        existing.id = UUID.randomUUID()
        whenever(activityRepository.findBySeasonAndSportAndLevel("2026/2027", "Futsal", "PETIZES"))
            .thenReturn(listOf(existing))

        val ex = assertThrows(pt.adcca.error.ConflictException::class.java) {
            activityService.createActivity(
                season = "2026/2027",
                sport = "Futsal",
                level = "PETIZES",
                schedule = slots.reversed(),
                coachId = null,
                price = BigDecimal("27.00"),
                location = "Pavilhão",
                program = "Regular",
                birthYears = listOf(2017),
                schoolYears = emptyList(),
                startDate = null,
                note = null,
                insuranceFee = null,
                annualEnrollmentFee = null,
            )
        }
        assertEquals("ACTIVITY_DUPLICATE", ex.code)
    }

    @Test
    fun `Should not treat the activity as a duplicate of itself on update`() {
        val slots = listOf(ScheduleSlot(Weekday.MONDAY, "17:00", "18:00"))
        val activity = futsalActivity(saves = true)
        activity.schedule = slots
        whenever(activityRepository.findBySeasonAndSportAndLevel("2026/2027", "Futsal", "PETIZES"))
            .thenReturn(listOf(activity))

        val result = activityService.updateActivity(
            id = activity.id!!,
            level = "PETIZES",
            schedule = slots,
            coachId = null,
            price = BigDecimal("27.00"),
            location = "Pavilhão",
            program = "Regular",
            birthYears = listOf(2017),
            schoolYears = emptyList(),
            startDate = null,
            note = null,
            insuranceFee = null,
            annualEnrollmentFee = null,
        )

        assertEquals(slots, result.schedule)
    }

    // --- Same sport+level+season price consistency guard ---

    @Test
    fun `Should reject creating activity when same sport+level+season has different price`() {
        val existing = createActivity(UUID.randomUUID(), "Futsal", "PETIZES") // price 27.00
        whenever(activityRepository.findBySeasonAndSportAndLevel("2026/2027", "Futsal", "PETIZES"))
            .thenReturn(listOf(existing))

        assertThrows(BadRequestException::class.java) {
            activityService.createActivity(
                season = "2026/2027",
                sport = "Futsal",
                level = "PETIZES",
                schedule = emptyList(),
                coachId = null,
                price = BigDecimal("30.00"),
                location = "Pavilhão",
                program = "Regular",
                birthYears = emptyList(),
                schoolYears = emptyList(),
                startDate = null,
                note = null,
                insuranceFee = null,
                annualEnrollmentFee = null,
            )
        }
    }

    @Test
    fun `Should allow creating activity when same sport+level+season shares the price (scale differs)`() {
        val existing = createActivity(UUID.randomUUID(), "Futsal", "PETIZES") // price 27.00
        whenever(activityRepository.findBySeasonAndSportAndLevel("2026/2027", "Futsal", "PETIZES"))
            .thenReturn(listOf(existing))
        whenever(activityRepository.save(any<Activity>())).thenAnswer { invocation ->
            (invocation.arguments[0] as Activity).also { it.id = UUID.randomUUID() }
        }

        val result = activityService.createActivity(
            season = "2026/2027",
            sport = "Futsal",
            level = "PETIZES",
            schedule = emptyList(),
            coachId = null,
            price = BigDecimal("27"), // same value, different scale
            location = "Pavilhão",
            program = "Regular",
            birthYears = emptyList(),
            schoolYears = emptyList(),
            startDate = null,
            note = null,
            insuranceFee = null,
            annualEnrollmentFee = null,
        )

        assertEquals(0, BigDecimal("27").compareTo(result.price))
    }

    @Test
    fun `Should reject updating activity to a price different from its sport+level+season group`() {
        val id = UUID.randomUUID()
        val target = createActivity(id, "Futsal", "PETIZES") // price 27.00
        val sibling = createActivity(UUID.randomUUID(), "Futsal", "PETIZES") // price 27.00
        whenever(activityRepository.findByIdWithLevel(id)).thenReturn(target)
        whenever(activityRepository.findBySeasonAndSportAndLevel("2026/2027", "Futsal", "PETIZES"))
            .thenReturn(listOf(target, sibling))

        assertThrows(BadRequestException::class.java) {
            activityService.updateActivity(
                id = id,
                level = "PETIZES",
                schedule = emptyList(),
                coachId = null,
                price = BigDecimal("31.00"),
                location = "Pavilhão",
                program = "Regular",
                birthYears = emptyList(),
                schoolYears = emptyList(),
                startDate = null,
                note = null,
                insuranceFee = null,
                annualEnrollmentFee = null,
            )
        }
    }

    @Test
    fun `Should allow updating activity price when it is the only one in its group (self excluded)`() {
        val id = UUID.randomUUID()
        val target = createActivity(id, "Futsal", "PETIZES") // price 27.00
        whenever(activityRepository.findByIdWithLevel(id)).thenReturn(target)
        whenever(activityRepository.findBySeasonAndSportAndLevel("2026/2027", "Futsal", "PETIZES"))
            .thenReturn(listOf(target))
        whenever(activityRepository.save(any<Activity>())).thenAnswer { it.arguments[0] }

        val result = activityService.updateActivity(
            id = id,
            level = "PETIZES",
            schedule = emptyList(),
            coachId = null,
            price = BigDecimal("31.00"),
            location = "Pavilhão",
            program = "Regular",
            birthYears = emptyList(),
            schoolYears = emptyList(),
            startDate = null,
            note = null,
            insuranceFee = null,
            annualEnrollmentFee = null,
        )

        assertEquals(0, BigDecimal("31.00").compareTo(result.price))
    }

    // --- Activity Delete / Force Delete / Delete by Sport ---

    @Test
    fun `Should delete activity when it has no history`() {
        val id = UUID.randomUUID()
        val activity = createActivity(id, "Futsal", "Petizes")
        whenever(activityRepository.findByIdWithLevel(id)).thenReturn(activity)
        whenever(deletionImpact.of(listOf(id))).thenReturn(noHistory)

        val result = activityService.deleteActivity(id)

        assertEquals(DeleteActivityResult.Deleted, result)
        verify(activityRepository).delete(activity)
    }

    @Test
    fun `Should not delete an activity with teams or enrollments without the explicit force`() {
        val id = UUID.randomUUID()
        val activity = createActivity(id, "Futsal", "Petizes")
        whenever(activityRepository.findByIdWithLevel(id)).thenReturn(activity)
        // No enrollments, but a team that trained: still history.
        whenever(deletionImpact.of(listOf(id))).thenReturn(DeletionImpact(0, 1, 12, 80, 0))

        val result = activityService.deleteActivity(id)

        assertEquals(12, (result as DeleteActivityResult.HasHistory).impact.events)
        verify(activityRepository, never()).delete(any())
    }

    @Test
    fun `Should throw NotFoundException when deleting unknown activity`() {
        val id = UUID.randomUUID()
        whenever(activityRepository.findByIdWithLevel(id)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            activityService.deleteActivity(id)
        }
    }

    @Test
    fun `Should force delete activity and its enrollments once its name is typed`() {
        val id = UUID.randomUUID()
        val activity = createActivity(id, "Futsal", "Petizes")
        whenever(activityRepository.findByIdWithLevel(id)).thenReturn(activity)
        val enrollment = mock(Enrollment::class.java)
        whenever(enrollmentRepository.findByActivityId(id)).thenReturn(listOf(enrollment))

        activityService.forceDeleteActivity(id, "futsal petizes")

        verify(deletionImpact).requireConfirmation("futsal petizes", "Futsal Petizes")
        verify(enrollmentRepository).deleteAll(listOf(enrollment))
        verify(activityRepository).delete(activity)
    }

    @Test
    fun `Should not force delete when the typed name is wrong`() {
        val id = UUID.randomUUID()
        whenever(activityRepository.findByIdWithLevel(id)).thenReturn(createActivity(id, "Futsal", "Petizes"))
        whenever(deletionImpact.requireConfirmation("x", "Futsal Petizes")).thenThrow(BadRequestException("no"))

        assertThrows(BadRequestException::class.java) { activityService.forceDeleteActivity(id, "x") }
        verify(activityRepository, never()).delete(any())
    }

    @Test
    fun `Should throw NotFoundException when force deleting unknown activity`() {
        val id = UUID.randomUUID()
        whenever(activityRepository.findByIdWithLevel(id)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            activityService.forceDeleteActivity(id, null)
        }
    }

    @Test
    fun `Should delete all activities of a sport with no history`() {
        val id1 = UUID.randomUUID()
        val id2 = UUID.randomUUID()
        val a1 = createActivity(id1, "Futsal", "Petizes")
        val a2 = createActivity(id2, "Futsal", "Benjamins")
        val other = createActivity(UUID.randomUUID(), "Voleibol", "Minis")
        whenever(activityRepository.findAll()).thenReturn(listOf(a1, a2, other))
        whenever(deletionImpact.of(listOf(id1, id2))).thenReturn(noHistory)
        whenever(enrollmentRepository.findByActivityId(id1)).thenReturn(emptyList())
        whenever(enrollmentRepository.findByActivityId(id2)).thenReturn(emptyList())

        activityService.deleteActivitiesBySport("Futsal", null)

        verify(deletionImpact, never()).requireConfirmation(any(), any())
        verify(activityRepository).deleteAll(listOf(a1, a2))
    }

    @Test
    fun `Should return activities for active season`() {
        val season = pt.adcca.model.Season(name = "2026/2027").also { it.isActive = true }
        whenever(seasonRepository.findByIsActiveTrue()).thenReturn(Optional.of(season))
        whenever(activityRepository.findBySeason("2026/2027")).thenReturn(listOf(createActivity(UUID.randomUUID(), "Futsal", "Petizes")))

        val result = activityService.getActivitiesForActiveSeason()

        assertEquals(1, result.size)
    }

    @Test
    fun `Should throw when no active season exists`() {
        whenever(seasonRepository.findByIsActiveTrue()).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            activityService.getActivitiesForActiveSeason()
        }
    }

    @Test
    fun `enrollmentCounts counts active and suspended enrollments per activity`() {
        val activityA = UUID.randomUUID()
        val activityB = UUID.randomUUID()
        val suspendedParent = UUID.randomUUID()
        val suspendedEnrollment = UUID.randomUUID()
        val roster = listOf(
            RosterKey(activityA, UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID()),
            RosterKey(activityA, UUID.randomUUID(), UUID.randomUUID(), suspendedParent),
            RosterKey(activityB, suspendedEnrollment, UUID.randomUUID(), UUID.randomUUID()),
        )
        whenever(enrollmentRepository.findRosterKeys(listOf(activityA, activityB), EnrollmentStatus.ACTIVE))
            .thenReturn(roster)
        whenever(feeSuspensionService.activeOn(any()))
            .thenReturn(ActiveSuspensions(setOf(suspendedParent), emptySet(), setOf(suspendedEnrollment)))

        val counts = activityService.enrollmentCounts(listOf(activityA, activityB))

        assertEquals(ActivityEnrollmentCounts(enrolled = 2, suspended = 1), counts[activityA])
        assertEquals(ActivityEnrollmentCounts(enrolled = 1, suspended = 1), counts[activityB])
    }
}
