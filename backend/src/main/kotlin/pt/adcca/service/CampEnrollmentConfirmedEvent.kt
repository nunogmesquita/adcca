package pt.adcca.service

import java.util.UUID

enum class CampProgram { COLONIAS, FERIAS }

/**
 * Published when a colónias or férias place is confirmed: a non-waitlisted sign-up or a waitlist
 * promotion. Consumed after commit to bill places confirmed after their billing month's run.
 */
data class CampEnrollmentConfirmedEvent(
    val program: CampProgram,
    val enrollmentId: UUID,
    val billingMonth: String,
)
