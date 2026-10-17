package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.Exercise
import pt.adcca.model.ExerciseVersion

interface ExerciseRepository : JpaRepository<Exercise, UUID>

interface ExerciseVersionRepository : JpaRepository<ExerciseVersion, UUID> {

    fun findByExerciseIdOrderByVersionNoDesc(exerciseId: UUID): List<ExerciseVersion>

    fun findByExerciseIdAndVersionNo(exerciseId: UUID, versionNo: Int): ExerciseVersion?
}
