package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "documents")
class Document(

    @Enumerated(EnumType.STRING)
    @Column(name = "entity_type", nullable = false, length = 10)
    var entityType: EntityType,

    @Column(name = "entity_id", nullable = false)
    var entityId: UUID,

    @Enumerated(EnumType.STRING)
    @Column(name = "doc_type", nullable = false, length = 20)
    var docType: DocumentType,

    @Column(name = "file_name", nullable = false)
    var fileName: String,

    @Column(name = "content_type", nullable = false, length = 100)
    var contentType: String,

    @Column(name = "file_size")
    var fileSize: Long? = null,

    @Column(name = "s3_key", nullable = false, length = 500)
    var s3Key: String,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    var status: DocumentStatus = DocumentStatus.PENDING,

    @Column(name = "uploaded_at")
    var uploadedAt: Instant? = null,

) : BaseEntity()
