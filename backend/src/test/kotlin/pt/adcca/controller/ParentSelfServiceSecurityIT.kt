package pt.adcca.controller

import java.time.Instant
import java.time.LocalDate
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.HttpHeaders
import org.springframework.http.MediaType
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.options
import org.springframework.test.web.servlet.post
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Athlete
import pt.adcca.model.OtpChallenge
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.OtpChallengeRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.service.ParentVerificationTokenService

/**
 * Parent self-service endpoints are public at the Spring Security layer and gated by the
 * email-OTP verification token plus an ownership check. These tests pin that gate down, because
 * the endpoints return a child's full personal record.
 */
class ParentSelfServiceSecurityIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var parentRepository: ParentRepository

    @Autowired
    private lateinit var athleteRepository: AthleteRepository

    @Autowired
    private lateinit var seasonRepository: SeasonRepository

    @Autowired
    private lateinit var tokenService: ParentVerificationTokenService

    @Autowired
    private lateinit var otpChallengeRepository: OtpChallengeRepository

    @Autowired
    private lateinit var passwordEncoder: PasswordEncoder

    private fun seedAthlete(): Athlete {
        val parent = parentRepository.save(
            Parent(
                name = "Owner Parent",
                email = "owner-${System.nanoTime()}@test.com",
                relation = ParentRelation.MAE,
                nif = "123456789",
            ),
        )
        return athleteRepository.save(
            Athlete(
                name = "Owned Athlete",
                birthDate = LocalDate.of(2016, 3, 1),
                gender = Gender.F,
                parent = parent,
            ),
        )
    }

    private fun activateSeason() {
        seasonRepository.saveAndFlush(Season(name = "2026/2027").apply { isActive = true })
    }

    @Test
    fun `renewal data is refused without a verification token`() {
        val athlete = seedAthlete()

        mockMvc.get("/api/v1/enrollments/athletes/${athlete.id}/renewal")
            .andExpect { status { isForbidden() } }
    }

    @Test
    fun `renewal data is refused to a verified parent who does not own the athlete`() {
        val athlete = seedAthlete()
        val strangerToken = tokenService.issue("stranger@test.com")

        mockMvc.get("/api/v1/enrollments/athletes/${athlete.id}/renewal") {
            header(ParentVerificationTokenService.HEADER, strangerToken)
        }.andExpect { status { isForbidden() } }
    }

    @Test
    fun `renewal data is served to the verified owner`() {
        val athlete = seedAthlete()
        val ownerToken = tokenService.issue(athlete.parent.email)

        mockMvc.get("/api/v1/enrollments/athletes/${athlete.id}/renewal") {
            header(ParentVerificationTokenService.HEADER, ownerToken)
        }.andExpect {
            status { isOk() }
            jsonPath("$.parent.nif") { value("123456789") }
        }
    }

    @Test
    fun `active sports are refused without a verification token`() {
        val athlete = seedAthlete()

        mockMvc.get("/api/v1/enrollments/athletes/${athlete.id}/active-sports")
            .andExpect { status { isForbidden() } }
    }

    @Test
    fun `active sports are served to the verified owner`() {
        activateSeason()
        val athlete = seedAthlete()

        mockMvc.get("/api/v1/enrollments/athletes/${athlete.id}/active-sports") {
            header(ParentVerificationTokenService.HEADER, tokenService.issue(athlete.parent.email))
        }.andExpect { status { isOk() } }
    }

    @Test
    fun `public athlete name search no longer exists`() {
        seedAthlete()

        mockMvc.get("/api/v1/enrollments/athletes/search") {
            param("name", "Owned")
        }.andExpect { status { isNotFound() } }
    }

    @Test
    fun `CORS preflight allows the parent verification header`() {
        mockMvc.options("/api/v1/enrollments/my-athletes") {
            header(HttpHeaders.ORIGIN, "http://localhost:5173")
            header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET")
            header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "x-parent-verification")
        }.andExpect {
            status { isOk() }
            header { string(HttpHeaders.ACCESS_CONTROL_ALLOW_HEADERS, "x-parent-verification") }
        }
    }

    @Test
    fun `OTP confirmation locks out after the maximum number of wrong codes`() {
        val email = "lockout-${System.nanoTime()}@test.com"
        otpChallengeRepository.save(
            OtpChallenge(
                email = email,
                codeHash = requireNotNull(passwordEncoder.encode(RIGHT_CODE)),
                expiresAt = Instant.now().plusSeconds(600),
            ),
        )

        // Each wrong code is rejected and counted; the counter must survive the request's rollback.
        repeat(MAX_ATTEMPTS) {
            confirm(email, WRONG_CODE).andExpect { status { isBadRequest() } }
        }

        // Even the right code is refused once the cap is reached.
        confirm(email, RIGHT_CODE).andExpect { status { isTooManyRequests() } }
    }

    @Test
    fun `wrong codes count across new codes and lock the email for requests and confirmations`() {
        val email = "email-lock-${System.nanoTime()}@test.com"
        seedChallenge(email)
        repeat(MAX_ATTEMPTS) { confirm(email, WRONG_CODE).andExpect { status { isBadRequest() } } }

        // A new code (as a resend would issue) gives a fresh per-code counter, not a fresh budget.
        otpChallengeRepository.deleteAll(otpChallengeRepository.findAll().filter { it.email == email })
        seedChallenge(email)
        repeat(MAX_FAILURES - MAX_ATTEMPTS - 1) {
            confirm(email, WRONG_CODE).andExpect { status { isBadRequest() } }
        }

        confirm(email, WRONG_CODE).andExpect {
            status { isTooManyRequests() }
            header { exists(HttpHeaders.RETRY_AFTER) }
            jsonPath("$.detail") { value(org.hamcrest.Matchers.containsString("este email está bloqueado até às")) }
        }
        confirm(email, RIGHT_CODE).andExpect { status { isTooManyRequests() } }
        mockMvc.post("/api/v1/enrollments/verify/request") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"email":"${email.uppercase()}"}"""
        }.andExpect {
            status { isTooManyRequests() }
            header { exists(HttpHeaders.RETRY_AFTER) }
        }
    }

    @Test
    fun `an email nobody registered locks the same way, so a lock reveals nothing`() {
        val email = "unknown-${System.nanoTime()}@test.com"
        // A code is issued for any email, registered or not, and wrong guesses lock it the same way.
        seedChallenge(email)
        repeat(MAX_ATTEMPTS) { confirm(email, WRONG_CODE).andExpect { status { isBadRequest() } } }
        otpChallengeRepository.deleteAll(otpChallengeRepository.findAll().filter { it.email == email })
        seedChallenge(email)
        repeat(MAX_FAILURES - MAX_ATTEMPTS - 1) { confirm(email, WRONG_CODE).andExpect { status { isBadRequest() } } }
        confirm(email, WRONG_CODE).andExpect { status { isTooManyRequests() } }
    }

    @Test
    fun `confirms for an email that was never sent a code do not lock it`() {
        val email = "never-asked-${System.nanoTime()}@test.com"
        repeat(MAX_FAILURES + 2) { confirm(email, WRONG_CODE).andExpect { status { isBadRequest() } } }
    }

    private fun seedChallenge(email: String) {
        otpChallengeRepository.save(
            OtpChallenge(
                email = email,
                codeHash = requireNotNull(passwordEncoder.encode(RIGHT_CODE)),
                expiresAt = Instant.now().plusSeconds(600),
            ),
        )
    }

    private fun confirm(email: String, code: String) =
        mockMvc.post("/api/v1/enrollments/verify/confirm") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"email":"$email","code":"$code"}"""
        }

    private companion object {
        const val MAX_ATTEMPTS = 5
        const val MAX_FAILURES = 10
        const val RIGHT_CODE = "123456"
        const val WRONG_CODE = "000000"
    }
}
