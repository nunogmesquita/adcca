package pt.adcca.service

import java.net.URL
import java.time.Duration
import org.springframework.stereotype.Service
import pt.adcca.config.StorageProperties
import software.amazon.awssdk.services.s3.S3Client
import software.amazon.awssdk.services.s3.model.CopyObjectRequest
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest
import software.amazon.awssdk.services.s3.model.DeleteObjectTaggingRequest
import software.amazon.awssdk.services.s3.model.HeadObjectRequest
import software.amazon.awssdk.services.s3.model.NoSuchKeyException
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

    override fun objectExists(key: String): Boolean {
        return try {
            s3Client.headObject(
                HeadObjectRequest.builder()
                    .bucket(storageProperties.bucketName)
                    .key(key)
                    .build(),
            )
            true
        } catch (_: NoSuchKeyException) {
            false
        }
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
}
