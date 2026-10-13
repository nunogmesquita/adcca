package pt.adcca.service

import java.net.URL
import java.time.Duration

interface StorageService {

    /**
     * Presigned PUT for [key]. The content type and length are signed into the URL, so the
     * upload must match what was validated when the URL was requested.
     */
    fun generatePresignedUploadUrl(
        key: String,
        contentType: String,
        contentLength: Long,
        expiry: Duration,
    ): URL

    fun generatePresignedDownloadUrl(
        key: String,
        expiry: Duration,
    ): URL

    /** Server-side upload, for files the backend itself owns (e.g. seed images). */
    fun putObject(key: String, contentType: String, content: ByteArray)

    fun objectExists(key: String): Boolean

    fun deleteObject(key: String)
}
