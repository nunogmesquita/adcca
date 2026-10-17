package pt.adcca.controller.dto

/**
 * Common enrollment submission fields shared between create and renewal requests.
 */
interface EnrollmentSubmissionFieldsRequest {
    val selections: List<ActivitySelectionRequest>
    val hasSibling: Boolean
    val isCoachChild: Boolean
    val consentCancel: Boolean
    val consentData: Boolean
    val consentImage: Boolean?
    val consentPhysical: Boolean?
    val observations: String?
}
