package pt.adcca.migration

import kotlin.text.Charsets.UTF_8
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.core.io.ClassPathResource
import org.springframework.jdbc.core.JdbcTemplate
import pt.adcca.TeamTestSupport
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.service.familychanges.SubmissionSnapshot

/** V105: the copies made before the form's every field was kept get what they lack. */
class SentCopiesMigrationIT : TeamTestSupport() {

    @Autowired private lateinit var jdbc: JdbcTemplate

    private lateinit var gym: Activity
    private lateinit var athlete: Athlete

    @BeforeEach
    fun seed() {
        gym = activity("Iniciação", sport = "Ginástica Acrobática")
        athlete = enrol("Ana", gym)
        jdbc.update(
            "UPDATE athletes SET height = 140, is_caldinhas_student = TRUE, is_educator_child = TRUE WHERE id = ?",
            athlete.id,
        )
    }

    private fun afterMigrating(copy: Map<String, Any?>?): Map<String, Any?>? {
        val submission = submissionRepository.saveAndFlush(
            EnrollmentSubmission(athlete = athlete, parent = athlete.parent, season = SEASON).apply { snapshot = copy },
        )
        jdbc.execute(ClassPathResource("db/migration/V105__complete_sent_copies.sql").getContentAsString(UTF_8))
        return submissionRepository.findById(submission.id!!).get().snapshot
    }

    @Test
    fun `an old copy gets the athlete's other fields and each activity's sport and level`() {
        val copy = afterMigrating(
            mapOf(
                "season" to SEASON,
                "athlete" to mapOf("name" to "Ana Costa"),
                "activities" to listOf(
                    mapOf("name" to "Futsal Extinto", "status" to "ACTIVE"),
                    mapOf("name" to "Ginástica Acrobática Iniciação", "status" to "WAITLISTED"),
                ),
                "observations" to "Só às terças",
            ),
        )!!

        // No "isEducatorChild": the club may have changed it since.
        assertThat(copy["athlete"]).isEqualTo(
            mapOf("name" to "Ana Costa", "height" to 140, "weight" to null, "isCaldinhasStudent" to true),
        )
        assertThat(copy["activities"]).isEqualTo(
            listOf(
                // No activity has this name any more.
                mapOf("name" to "Futsal Extinto", "status" to "ACTIVE", "sport" to "Futsal Extinto", "level" to ""),
                mapOf(
                    "name" to "Ginástica Acrobática Iniciação",
                    "status" to "WAITLISTED",
                    "sport" to "Ginástica Acrobática",
                    "level" to "Iniciação",
                ),
            ),
        )
        assertThat(copy["observations"]).isEqualTo("Só às terças")
    }

    @Test
    fun `a complete copy stays as it is, and no copy is made up`() {
        val submission = EnrollmentSubmission(athlete = athlete, parent = athlete.parent, season = SEASON)
        submission.enrollments.add(Enrollment(submission = submission, athlete = athlete, activity = gym))
        // Sent without a height: the one the athlete has now is not what the parent wrote.
        val complete = SubmissionSnapshot.of(submission)

        assertThat(afterMigrating(complete)).isEqualTo(complete)
        assertThat(afterMigrating(null)).isNull()
    }
}
