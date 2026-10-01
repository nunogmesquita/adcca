package pt.adcca.service

import java.math.BigDecimal
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.eq
import org.mockito.kotlin.whenever
import pt.adcca.error.BadRequestException
import pt.adcca.model.Activity
import pt.adcca.model.EnrollmentStatus
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.EnrollmentRepository

@ExtendWith(MockitoExtension::class)
class EnrollmentStatusResolverTest {

    @Mock
    private lateinit var activityRepository: ActivityRepository

    @Mock
    private lateinit var enrollmentRepository: EnrollmentRepository

    private val capacityHelper = CapacityHelper()

    private val resolver by lazy {
        EnrollmentStatusResolver(activityRepository, enrollmentRepository, capacityHelper)
    }

    private fun activity(maxAthletes: Int?, waitlistEnabled: Boolean): Activity {
        val activity = Activity(
            sport = "Futsal",
            level = "PETIZES",
            season = "2026/2027",
            schedule = emptyList(),
            price = BigDecimal("30.00"),
            location = "Pavilhão",
            program = "Regular",
            birthYears = emptyList(),
            schoolYears = emptyList(),
            maxAthletes = maxAthletes,
            waitlistEnabled = waitlistEnabled,
        )
        activity.id = UUID.randomUUID()
        return activity
    }

    @Test
    fun `resolves ACTIVE when under capacity`() {
        val activity = activity(maxAthletes = 10, waitlistEnabled = true)
        whenever(enrollmentRepository.countByActivityIdAndStatus(any(), eq(EnrollmentStatus.ACTIVE)))
            .thenReturn(5L)

        assertEquals(EnrollmentStatus.ACTIVE, resolver.resolve(activity))
    }

    @Test
    fun `resolves ACTIVE when capacity is unlimited`() {
        val activity = activity(maxAthletes = null, waitlistEnabled = false)
        whenever(enrollmentRepository.countByActivityIdAndStatus(any(), eq(EnrollmentStatus.ACTIVE)))
            .thenReturn(9999L)

        assertEquals(EnrollmentStatus.ACTIVE, resolver.resolve(activity))
    }

    @Test
    fun `resolves WAITLISTED when full and waitlist enabled`() {
        val activity = activity(maxAthletes = 10, waitlistEnabled = true)
        whenever(enrollmentRepository.countByActivityIdAndStatus(any(), eq(EnrollmentStatus.ACTIVE)))
            .thenReturn(10L)

        assertEquals(EnrollmentStatus.WAITLISTED, resolver.resolve(activity))
    }

    @Test
    fun `throws when full and waitlist disabled`() {
        val activity = activity(maxAthletes = 10, waitlistEnabled = false)
        whenever(enrollmentRepository.countByActivityIdAndStatus(any(), eq(EnrollmentStatus.ACTIVE)))
            .thenReturn(10L)

        assertThrows(BadRequestException::class.java) {
            resolver.resolve(activity)
        }
    }

    @Test
    fun `locks the activity row before checking capacity`() {
        val activity = activity(maxAthletes = 10, waitlistEnabled = true)
        whenever(enrollmentRepository.countByActivityIdAndStatus(any(), eq(EnrollmentStatus.ACTIVE)))
            .thenReturn(0L)

        resolver.resolve(activity)

        org.mockito.kotlin.verify(activityRepository).findByIdForUpdate(activity.id!!)
    }
}
