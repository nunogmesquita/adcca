package pt.adcca.controller.dto

/**
 * Common enrollment submission fields shared between create and renewal requests.
 */
interface EnrollmentSubmissionFieldsRequest {
    val selections: List<ActivitySelectionRequest>

    /** Claimed on the public form; only noted for admins (sibling status is derived). */
    val hasSibling: Boolean?

    val isCoachChild: Boolean
    val consentCancel: Boolean
    val consentData: Boolean
    val consentImage: Boolean?
    val consentPhysical: Boolean?
    val consentParentHeights: Boolean?
    val observations: String?
}
