package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Season
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.SeasonRepository
import java.util.UUID

@Service
class SeasonService(
    private val seasonRepository: SeasonRepository,
    private val activityRepository: ActivityRepository,
) {

    fun getAllSeasons(): List<Season> {
        return seasonRepository.findAll().sortedByDescending { it.name }
    }

    fun getActiveSeason(): Season {
        return seasonRepository.findByIsActiveTrue()
            .orElseThrow { NotFoundException("Nenhuma época ativa definida") }
    }

    @Transactional
    fun createSeason(
        name: String,
        copyFromSeason: String?,
        activityIdsToCopy: List<UUID>?,
    ): Season {
        // Validate format YYYY/YYYY+1
        if (!name.matches(Regex("""\d{4}/\d{4}"""))) {
            throw BadRequestException("Formato de época inválido. Use YYYY/YYYY (ex: 2027/2028)")
        }

        // Check if already exists
        if (seasonRepository.findByName(name).isPresent) {
            throw BadRequestException("A época '$name' já existe")
        }

        val season = seasonRepository.save(Season(name = name))

        // Copy activities if requested
        if (copyFromSeason != null && !activityIdsToCopy.isNullOrEmpty()) {
            val activitiesToCopy = activityRepository.findAllById(activityIdsToCopy)
                .filter { it.season == copyFromSeason }

            activitiesToCopy.forEach { source ->
                activityRepository.save(
                    Activity(
                        code = generateActivityCode(
                            sport = source.sport,
                            program = source.program,
                            season = name,
                        ),
                        sport = source.sport,
                        level = source.level,
                        season = name,
                        schedule = source.schedule.toList(),
                        coach = source.coach,
                        price = source.price,
                        location = source.location,
                        program = source.program,
                        birthYears = source.birthYears.toList(),
                        schoolYears = source.schoolYears.toList(),
                        startDate = null,
                        note = source.note,
                    ),
                )
            }
        }

        return season
    }

    @Transactional
    fun activateSeason(id: UUID): Season {
        val season = seasonRepository.findById(id)
            .orElseThrow { NotFoundException("Época não encontrada") }
        seasonRepository.deactivateAll()
        season.isActive = true
        return seasonRepository.save(season)
    }

    private fun generateActivityCode(
        sport: pt.adcca.model.enums.Sport,
        program: pt.adcca.model.enums.Program,
        season: String,
    ): String {
        val prefix = if (program == pt.adcca.model.enums.Program.HOOPI) {
            "H-${sport.codePrefix}"
        } else {
            sport.codePrefix
        }

        // Find the next available number for this prefix in the target season
        val existingCodes = activityRepository.findBySeason(season)
            .map { it.code }
            .filter { it.startsWith(prefix) }

        val maxNumber = existingCodes.mapNotNull { code ->
            code.removePrefix(prefix).toIntOrNull()
        }.maxOrNull() ?: 0

        return "$prefix${maxNumber + 1}"
    }
}
