package pt.adcca.service

import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.BlackoutRequest
import pt.adcca.controller.dto.BlackoutResponse
import pt.adcca.controller.dto.toResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.SeasonBlackout
import pt.adcca.model.enums.BlackoutKind
import pt.adcca.repository.SeasonBlackoutRepository

/** The club-wide days nobody trains in a season: national holidays and school breaks. */
@Service
class SeasonBlackoutService(private val repository: SeasonBlackoutRepository) {

    /** Lists a season's club-wide blackouts, writing the national holidays the first time. */
    @Transactional
    fun list(season: String): List<BlackoutResponse> {
        seedHolidays(season)
        return repository.findBySeasonAndTeamIdIsNullOrderByStartDate(season).map { it.toResponse() }
    }

    @Transactional
    fun create(season: String, request: BlackoutRequest): BlackoutResponse {
        seasonStartYear(season)
        return repository.save(apply(SeasonBlackout(season, null, BlackoutKind.SCHOOL_BREAK, "", MIN, MIN), request))
            .toResponse()
    }

    @Transactional
    fun update(id: UUID, request: BlackoutRequest): BlackoutResponse {
        val blackout = repository.findById(id).orElseThrow { NotFoundException(Messages.BLACKOUT_NOT_FOUND) }
        if (blackout.teamId != null) throw NotFoundException(Messages.BLACKOUT_NOT_FOUND)
        return repository.save(apply(blackout, request)).toResponse()
    }

    @Transactional
    fun delete(id: UUID) {
        val blackout = repository.findById(id).orElseThrow { NotFoundException(Messages.BLACKOUT_NOT_FOUND) }
        if (blackout.teamId != null) throw NotFoundException(Messages.BLACKOUT_NOT_FOUND)
        repository.delete(blackout)
    }

    private fun apply(target: SeasonBlackout, request: BlackoutRequest): SeasonBlackout {
        val start = request.startDate!!
        val end = request.endDate!!
        if (end.isBefore(start)) throw BadRequestException(Messages.BLACKOUT_DATES)
        val kind = request.kind ?: BlackoutKind.SCHOOL_BREAK
        if (kind == BlackoutKind.TEAM) throw BadRequestException(Messages.BLACKOUT_KIND)
        target.name = request.name!!.trim()
        target.startDate = start
        target.endDate = end
        target.kind = kind
        return target
    }

    private fun seedHolidays(season: String) {
        if (repository.existsBySeasonAndKindAndTeamIdIsNull(season, BlackoutKind.HOLIDAY)) return
        val first = seasonStartYear(season)
        val from = LocalDate.of(first, SEASON_FIRST_MONTH, 1)
        val to = LocalDate.of(first + 1, SEASON_FIRST_MONTH, 1).minusDays(1)
        val holidays = (PortugueseHolidays.of(first) + PortugueseHolidays.of(first + 1))
            .filter { !it.date.isBefore(from) && !it.date.isAfter(to) }
        repository.saveAll(
            holidays.map { SeasonBlackout(season, null, BlackoutKind.HOLIDAY, it.name, it.date, it.date) },
        )
    }

    companion object {
        private const val SEASON_FIRST_MONTH = 9
        private val MIN: LocalDate = LocalDate.of(2000, 1, 1)
        private val SEASON_NAME = Regex("^(\\d{4})/(\\d{4})$")

        /** 2026 for "2026/2027". */
        fun seasonStartYear(season: String): Int {
            val match = SEASON_NAME.matchEntire(season)
            val years = match?.destructured?.toList()?.map { it.toInt() }
            if (years == null || years[1] != years[0] + 1) {
                throw BadRequestException(Messages.SEASON_NAME_INVALID.format(season))
            }
            return years[0]
        }
    }
}
