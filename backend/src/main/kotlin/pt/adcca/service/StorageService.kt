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

    /**
     * Presigned PUT that also tags the object with [tagging] (`status=PENDING`), so a lifecycle rule
     * removes it if the upload is never confirmed. The client must send the same `x-amz-tagging` header.
     */
    fun generatePresignedTaggedUploadUrl(
        key: String,
        contentType: String,
        contentLength: Long,
        expiry: Duration,
        tagging: String,
    ): URL

    /** Drops every tag of [key], once its upload is confirmed and it must stay. */
    fun removeTags(key: String)

    fun generatePresignedDownloadUrl(
        key: String,
        expiry: Duration,
    ): URL

    /** The first [length] bytes of [key] (all of it when smaller), or null when nothing is stored there. */
    fun readStart(key: String, length: Int): ByteArray?

    fun deleteObject(key: String)

    /** Copies the file at [sourceKey] to [targetKey] in the same bucket. */
    fun copyObject(sourceKey: String, targetKey: String)
}
