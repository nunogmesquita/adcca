package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import pt.adcca.model.Exercise
import pt.adcca.model.ExerciseFavourite
import pt.adcca.model.ExerciseVersion

interface ExerciseRepository : JpaRepository<Exercise, UUID>

interface ExerciseVersionRepository : JpaRepository<ExerciseVersion, UUID>

interface ExerciseFavouriteRepository : JpaRepository<ExerciseFavourite, UUID> {

    fun findByCoachId(coachId: UUID): List<ExerciseFavourite>

    fun deleteByCoachIdAndExerciseId(coachId: UUID, exerciseId: UUID)

    /** Stars it once, however many times it is asked. */
    @Modifying
    @Query(
        value = """
            INSERT INTO exercise_favourites (id, coach_id, exercise_id, created_at, updated_at)
            VALUES (gen_random_uuid(), :coachId, :exerciseId, now(), now())
            ON CONFLICT (coach_id, exercise_id) DO NOTHING
        """,
        nativeQuery = true,
    )
    fun add(@Param("coachId") coachId: UUID, @Param("exerciseId") exerciseId: UUID)
}
