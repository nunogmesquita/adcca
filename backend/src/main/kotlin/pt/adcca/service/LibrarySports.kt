package pt.adcca.service

import org.springframework.stereotype.Component
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.controller.dto.ExerciseRequest

/**
 * Which sport an exercise or a template belongs to. Only sports whose teams plan have a library;
 * futsal is the one when none is named, as everything was before the library had sports.
 */
@Component
class LibrarySports {

    fun require(sport: String?): String {
        val named = sport?.trim()?.ifEmpty { null } ?: return SportRules.FUTSAL
        if (!TeamFeatures.of(named, "").full) throw BadRequestException(Messages.LIBRARY_SPORT_INVALID.format(named))
        return named
    }

    companion object {
        /**
         * The referencial (moments, princípios, fundamentos, ações), the FPF categories and the
         * numerical relations are futsal's, so another sport's exercise keeps none of them.
         */
        fun forSport(request: ExerciseRequest, sport: String): ExerciseRequest =
            if (sport == SportRules.FUTSAL || request.details == null) {
                request
            } else {
                request.copy(
                    details = request.details.copy(
                        fpfCategory = null,
                        moment = null,
                        principles = emptyList(),
                        fundamentos = emptyList(),
                        actions = emptyList(),
                        numericalRelation = null,
                        goalkeeper = false,
                    ),
                )
            }
    }
}
