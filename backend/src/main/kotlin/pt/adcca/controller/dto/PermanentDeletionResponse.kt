package pt.adcca.controller.dto

/** HARD_DELETED (the record is gone) or ANONYMIZED (kept for the records that need it, data stripped). */
data class PermanentDeletionResponse(val outcome: String)
