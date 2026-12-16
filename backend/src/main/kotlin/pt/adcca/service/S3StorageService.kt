package pt.adcca.service

import java.net.URL
import java.time.Duration
import org.springframework.stereotype.Service
import pt.adcca.config.StorageProperties
import software.amazon.awssdk.services.s3.S3Client
import software.amazon.awssdk.services.s3.model.CopyObjectRequest
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest
import software.amazon.awssdk.services.s3.model.DeleteObjectTaggingRequest
import software.amazon.awssdk.services.s3.model.GetObjectRequest
import software.amazon.awssdk.services.s3.model.NoSuchKeyException
import software.amazon.awssdk.services.s3.model.S3Exception
import software.amazon.awssdk.services.s3.presigner.S3Presigner
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest
import software.amazon.awssdk.services.s3.presigner.model.PutObjectPresignRequest

@Service
class S3StorageService(
    private val s3Client: S3Client,
    private val s3Presigner: S3Presigner,
    private val storageProperties: StorageProperties,
) : StorageService {

    override fun generatePresignedUploadUrl(
        key: String,
        contentType: String,
        contentLength: Long,
        expiry: Duration,
    ): URL {
        val presignRequest = PutObjectPresignRequest.builder()
            .signatureDuration(expiry)
            .putObjectRequest { put ->
                put.bucket(storageProperties.bucketName)
                    .key(key)
                    .contentType(contentType)
                    .contentLength(contentLength)
            }
            .build()

        return s3Presigner.presignPutObject(presignRequest).url()
    }

    override fun generatePresignedTaggedUploadUrl(
        key: String,
        contentType: String,
        contentLength: Long,
        expiry: Duration,
        tagging: String,
    ): URL {
        val presignRequest = PutObjectPresignRequest.builder()
            .signatureDuration(expiry)
            .putObjectRequest { put ->
                put.bucket(storageProperties.bucketName)
                    .key(key)
                    .contentType(contentType)
                    .contentLength(contentLength)
                    .tagging(tagging)
            }
            .build()

        return s3Presigner.presignPutObject(presignRequest).url()
    }

    override fun removeTags(key: String) {
        s3Client.deleteObjectTagging(
            DeleteObjectTaggingRequest.builder()
                .bucket(storageProperties.bucketName)
                .key(key)
                .build(),
        )
    }

    override fun generatePresignedDownloadUrl(
        key: String,
        expiry: Duration,
    ): URL {
        val presignRequest = GetObjectPresignRequest.builder()
            .signatureDuration(expiry)
            .getObjectRequest { get ->
                get.bucket(storageProperties.bucketName)
                    .key(key)
            }
            .build()

        return s3Presigner.presignGetObject(presignRequest).url()
    }

    override fun readStart(key: String, length: Int): ByteArray? =
        try {
            s3Client.getObjectAsBytes(
                GetObjectRequest.builder()
                    .bucket(storageProperties.bucketName)
                    .key(key)
                    .range("bytes=0-${length - 1}")
                    .build(),
            ).asByteArray()
        } catch (_: NoSuchKeyException) {
            null
        } catch (e: S3Exception) {
            // An empty file has no byte 0 to give: S3 answers 416 to the range.
            if (e.statusCode() == RANGE_NOT_SATISFIABLE) ByteArray(0) else throw e
        }

    override fun copyObject(sourceKey: String, targetKey: String) {
        s3Client.copyObject(
            CopyObjectRequest.builder()
                .sourceBucket(storageProperties.bucketName)
                .sourceKey(sourceKey)
                .destinationBucket(storageProperties.bucketName)
                .destinationKey(targetKey)
                .build(),
        )
    }

    override fun deleteObject(key: String) {
        s3Client.deleteObject(
            DeleteObjectRequest.builder()
                .bucket(storageProperties.bucketName)
                .key(key)
                .build(),
        )
    }

    private companion object {
        const val RANGE_NOT_SATISFIABLE = 416
    }
}
