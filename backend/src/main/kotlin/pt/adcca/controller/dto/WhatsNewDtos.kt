package pt.adcca.controller.dto

import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min

private const val MAX_ENTRY = 100_000L

/** The number of the last "Novidades" entry the account read in this portal; 0 when it never read any. */
data class WhatsNewReadResponse(val lastEntry: Int)

data class WhatsNewReadRequest(
    /** Entries count from 1 up; the maximum only keeps out nonsense. */
    @field:Min(1)
    @field:Max(MAX_ENTRY)
    val lastEntry: Int,
)
