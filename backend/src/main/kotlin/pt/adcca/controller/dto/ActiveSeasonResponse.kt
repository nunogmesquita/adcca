package pt.adcca.controller.dto

/** [endDate] is the season's last day (ISO date), from the configured season end. */
data class ActiveSeasonResponse(val name: String, val endDate: String)
