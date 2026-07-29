package pt.adcca.service

import java.net.URL
import java.time.Duration

interface StorageService {

    fun generatePresignedUploadUrl(
        key: String,
        contentType: String,
        expiry: Duration,
    ): URL

    fun generatePresignedDownloadUrl(
        key: String,
        expiry: Duration,
    ): URL

    fun objectExists(key: String): Boolean

    fun deleteObject(key: String)
}
