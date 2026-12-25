package pt.adcca.config

import org.springframework.boot.context.properties.ConfigurationProperties

private const val MAX_FILE_SIZE_MB = 10L
private const val MAX_RESOURCE_FILE_SIZE_MB = 25L
private const val MAX_GALLERY_MEDIA_SIZE_MB = 500L
private const val MAX_DOSSIER_SIZE_MB = 100L
private const val BYTES_PER_KB = 1024L
private const val KB_PER_MB = 1024L
private const val DEFAULT_PRESIGN_EXPIRY_MINUTES = 15L

@ConfigurationProperties(prefix = "app.storage")
data class StorageProperties(
    val bucketName: String = "adcca-documents",
    val region: String = "eu-west-1",
    val endpoint: String? = null,
    val presignedUploadExpiryMinutes: Long = DEFAULT_PRESIGN_EXPIRY_MINUTES,
    val presignedDownloadExpiryMinutes: Long = DEFAULT_PRESIGN_EXPIRY_MINUTES,
    val maxFileSizeBytes: Long = MAX_FILE_SIZE_MB * KB_PER_MB * BYTES_PER_KB,

    /** Coaches share whole manuals, far larger than a scanned licence. */
    val maxResourceFileSizeBytes: Long = MAX_RESOURCE_FILE_SIZE_MB * KB_PER_MB * BYTES_PER_KB,

    /** A gallery video is the phone's original file, up to five minutes long. */
    val maxGalleryMediaSizeBytes: Long = MAX_GALLERY_MEDIA_SIZE_MB * KB_PER_MB * BYTES_PER_KB,

    /** A training dossier holds a whole season of plans, drawings included. */
    val maxDossierSizeBytes: Long = MAX_DOSSIER_SIZE_MB * KB_PER_MB * BYTES_PER_KB,
)
