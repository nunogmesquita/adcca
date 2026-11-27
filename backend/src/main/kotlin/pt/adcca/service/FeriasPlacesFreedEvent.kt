package pt.adcca.service

import java.util.UUID

/**
 * Places may have freed up in a Férias edition (a cancellation, days removed, a refused or expired
 * offer, more capacity): the waiting list offers them, in the same transaction.
 */
data class FeriasPlacesFreedEvent(val editionId: UUID)
