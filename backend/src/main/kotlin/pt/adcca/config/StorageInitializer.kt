package pt.adcca.config

import org.slf4j.LoggerFactory
import org.springframework.boot.context.event.ApplicationReadyEvent
import org.springframework.context.annotation.Profile
import org.springframework.context.event.EventListener
import org.springframework.core.Ordered
import org.springframework.core.annotation.Order
import org.springframework.stereotype.Component
import software.amazon.awssdk.services.s3.S3Client
import software.amazon.awssdk.services.s3.model.BucketAlreadyExistsException
import software.amazon.awssdk.services.s3.model.BucketAlreadyOwnedByYouException
import software.amazon.awssdk.services.s3.model.CORSConfiguration
import software.amazon.awssdk.services.s3.model.CORSRule
import software.amazon.awssdk.services.s3.model.CreateBucketRequest
import software.amazon.awssdk.services.s3.model.PutBucketCorsRequest

@Component
@Profile("local")
class StorageInitializer(
    private val s3Client: S3Client,
    private val storageProperties: StorageProperties,
    private val corsProperties: CorsProperties,
) {

    private val log = LoggerFactory.getLogger(javaClass)

    // Before other ready listeners that write to the bucket (EquipmentImageBackfill).
    @Order(Ordered.HIGHEST_PRECEDENCE)
    @EventListener(ApplicationReadyEvent::class)
    fun initBucket() {
        try {
            s3Client.createBucket(
                CreateBucketRequest.builder()
                    .bucket(storageProperties.bucketName)
                    .build(),
            )
            log.info("Created S3 bucket: {}", storageProperties.bucketName)
        } catch (_: BucketAlreadyExistsException) {
            log.debug("S3 bucket already exists: {}", storageProperties.bucketName)
        } catch (_: BucketAlreadyOwnedByYouException) {
            log.debug("S3 bucket already owned: {}", storageProperties.bucketName)
        }

        val corsRule = CORSRule.builder()
            .allowedOrigins(corsProperties.allowedOrigins)
            .allowedMethods("PUT", "GET")
            .allowedHeaders("*")
            .maxAgeSeconds(CORS_MAX_AGE_SECONDS)
            .build()

        s3Client.putBucketCors(
            PutBucketCorsRequest.builder()
                .bucket(storageProperties.bucketName)
                .corsConfiguration(CORSConfiguration.builder().corsRules(corsRule).build())
                .build(),
        )
        log.info("Configured CORS on bucket: {}", storageProperties.bucketName)
    }

    companion object {
        private const val CORS_MAX_AGE_SECONDS = 3600
    }
}
