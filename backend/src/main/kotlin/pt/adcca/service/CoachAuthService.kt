package pt.adcca.service

import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import pt.adcca.error.NotFoundException
import pt.adcca.model.Coach
import pt.adcca.repository.CoachRepository

/**
 * Resolves the currently authenticated Coach from the JWT token.
 * In non-prod (cognito.enabled=false), falls back to the first coach in the database.
 */
@Service
class CoachAuthService(
    private val coachRepository: CoachRepository,
    @Value("\${cognito.enabled:true}") private val cognitoEnabled: Boolean,
) {

    private val log = LoggerFactory.getLogger(CoachAuthService::class.java)

    /**
     * Resolves a Coach entity from the JWT's "sub" claim (Cognito user ID).
     * In non-prod mode, returns the first coach with a cognito_sub set,
     * or the very first coach in the database as a fallback.
     */
    fun resolveCoach(jwt: Jwt?): Coach {
        if (!cognitoEnabled || jwt == null) {
            return fallbackCoach()
        }

        val sub = jwt.subject
            ?: throw NotFoundException("JWT does not contain a sub claim")

        return coachRepository.findByCognitoSub(sub)
            ?: throw NotFoundException("Nenhum treinador associado a esta conta")
    }

    private fun fallbackCoach(): Coach {
        val coaches = coachRepository.findAll()
        val withSub = coaches.firstOrNull { it.cognitoSub != null }
        if (withSub != null) {
            log.debug("DEV mode: using coach with cognito_sub: {}", withSub.name)
            return withSub
        }
        return coaches.firstOrNull()
            ?: throw NotFoundException("Nenhum treinador encontrado na base de dados")
    }
}
