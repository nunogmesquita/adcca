package pt.adcca.model.gallery

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table
import java.util.UUID
import pt.adcca.model.BaseEntity

enum class GalleryItemKind { PHOTO, VIDEO }

/** PENDING until both files reached storage; only ACTIVE items are listed. */
enum class GalleryItemStatus { PENDING, ACTIVE }

/**
 * One photo or video of an album. A photo is the browser-resized copy, a video the original file;
 * both carry a small JPEG thumbnail for the grid.
 */
@Entity
@Table(name = "gallery_items")
class GalleryItem(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "album_id", nullable = false)
    var album: GalleryAlbum,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    var kind: GalleryItemKind,

    @Column(name = "media_document_id", nullable = false)
    var mediaDocumentId: UUID,

    @Column(name = "thumb_document_id", nullable = false)
    var thumbDocumentId: UUID,

    @Column(name = "size_bytes", nullable = false)
    var sizeBytes: Long,

    var width: Int? = null,

    var height: Int? = null,

    @Column(name = "duration_seconds")
    var durationSeconds: Int? = null,

    @Column(name = "uploaded_by_name")
    var uploadedByName: String? = null,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    var status: GalleryItemStatus = GalleryItemStatus.PENDING,

) : BaseEntity()
