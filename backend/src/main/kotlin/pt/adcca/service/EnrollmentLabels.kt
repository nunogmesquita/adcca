package pt.adcca.service

import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus

/** The activity as an email lists it; a waitlisted one says so, with its place when known. */
fun Enrollment.emailLabel(waitlistPosition: Int?): String {
    val label = "${activity.sport} - ${activity.level}"
    if (status != EnrollmentStatus.WAITLISTED) return label
    val place = waitlistPosition?.let { ", posição $it" }.orEmpty()
    return "$label (lista de espera$place)"
}
