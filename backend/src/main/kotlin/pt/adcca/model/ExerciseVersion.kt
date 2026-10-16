package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import java.util.UUID
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

/** One saved state of a library exercise, kept so an overwrite can be undone. */
@Entity
@Table(name = "exercise_versions")
class ExerciseVersion(

    @Column(name = "exercise_id", nullable = false)
    var exerciseId: UUID,

    @Column(name = "version_no", nullable = false)
    var versionNo: Int,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    var content: ExerciseContent,

    @Column(name = "author_id")
    var authorId: UUID? = null,

) : BaseEntity()
