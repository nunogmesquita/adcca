package pt.adcca.service

import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import pt.adcca.error.ForbiddenException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.error.UnauthorizedException
import pt.adcca.model.Coach
import pt.adcca.repository.CoachRepository

/**
 * Resolves the currently authenticated Coach from the JWT token.
 * In non-prod (cognito.enabled=false), falls back to the first coach in the database.
 * With Cognito on there is never a fallback: no token is a 401, and a signed-in account that is
 * not linked to a coach (an admin, for instance) is a 403 with code [NOT_A_COACH].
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
        if (!cognitoEnabled) {
            return fallbackCoach()
        }

        val sub = jwt?.subject
            ?: throw UnauthorizedException("Sessão inválida")

        val coach = coachRepository.findByCognitoSub(sub)
            ?: throw ForbiddenException("Nenhum treinador associado a esta conta", NOT_A_COACH)
        // Deactivating removes the Cognito group, but a token issued before stays valid for up to an
        // hour: refuse it here so access ends at once.
        if (!coach.active) throw ForbiddenException(Messages.COACH_INACTIVE, COACH_INACTIVE)
        return coach
    }

    /** The coach behind the JWT, or null for an account without one, such as an admin who doesn't coach. */
    fun findCoach(jwt: Jwt?): Coach? =
        try {
            resolveCoach(jwt)
        } catch (_: ForbiddenException) {
            null
        } catch (_: NotFoundException) {
            // Local runs without any coach in the database.
            null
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

    companion object {
        const val NOT_A_COACH = "NOT_A_COACH"
        const val COACH_INACTIVE = "COACH_INACTIVE"
    }
}
