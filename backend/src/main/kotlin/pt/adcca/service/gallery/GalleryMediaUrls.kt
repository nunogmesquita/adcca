package pt.adcca.service.gallery

import com.fasterxml.jackson.module.kotlin.jacksonObjectMapper
import java.security.KeyFactory
import java.security.PrivateKey
import java.security.Signature
import java.security.spec.PKCS8EncodedKeySpec
import java.time.Duration
import java.time.Instant
import java.util.Base64
import java.util.UUID
import org.slf4j.LoggerFactory
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.stereotype.Component
import pt.adcca.config.GalleryProperties
import pt.adcca.config.StorageProperties
import pt.adcca.model.Document
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.service.StorageService
import software.amazon.awssdk.regions.Region
import software.amazon.awssdk.services.secretsmanager.SecretsManagerClient

/**
 * Signed links to gallery files.
 *
 * In prod they go through the site's CloudFront (`<mediaBaseUrl>/galeria-media/...`), whose free
 * tier covers what parents watch, with a canned-policy signature. Each link expires at the end of
 * the next fixed window of [GalleryProperties.linkWindowHours], so the same file keeps the same URL
 * for hours and browsers reuse what they already downloaded. Elsewhere they are presigned S3 links.
 */
@Component
@EnableConfigurationProperties(GalleryProperties::class)
class GalleryMediaUrls(
    private val properties: GalleryProperties,
    private val storageService: StorageService,
    private val storageProperties: StorageProperties,
) {
    private val log = LoggerFactory.getLogger(javaClass)

    private val signer: CloudFrontSigner? by lazy { properties.cloudfrontSecretId?.let(::loadSigner) }

    /** Links for the confirmed documents among [documents], by document id. */
    fun urls(documents: Collection<Document>, now: Instant = Instant.now()): Map<UUID, String> {
        val active = documents.filter { it.status == DocumentStatus.ACTIVE }
        val cloudFront = signer
        val base = properties.mediaBaseUrl?.trimEnd('/')
        if (cloudFront == null || base == null) {
            val expiry = Duration.ofHours(properties.linkWindowHours)
            return active.associate {
                it.id!! to storageService.generatePresignedDownloadUrl(it.s3Key, expiry).toString()
            }
        }
        val expires = windowEnd(now)
        return active.associate { it.id!! to cloudFront.sign("$base/${it.s3Key}", expires) }
    }

    /** The end of the window after the current one: a link lives between one and two windows. */
    internal fun windowEnd(now: Instant): Long {
        val window = Duration.ofHours(properties.linkWindowHours).seconds
        return (now.epochSecond / window + 2) * window
    }

    /** The signer, or null (presigned S3 links) while the key is not in the secret yet. */
    private fun loadSigner(secretId: String): CloudFrontSigner? {
        val json = SecretsManagerClient.builder()
            .region(Region.of(storageProperties.region))
            .build()
            .use { it.getSecretValue { r -> r.secretId(secretId) }.secretString() }
        return signerFrom(secretId, json)
    }

    /** The signer that the secret's [json] describes, or null while it lacks a field. */
    internal fun signerFrom(secretId: String, json: String): CloudFrontSigner? {
        val secret = jacksonObjectMapper().readTree(json)
        val keyPairId = secret.path(KEY_PAIR_ID_FIELD).asText()
        val pem = secret.path(PRIVATE_KEY_FIELD).asText()
        if (keyPairId.isBlank() || pem.isBlank()) {
            log.warn(
                "{} lacks {} or {}: gallery links fall back to presigned S3",
                secretId,
                KEY_PAIR_ID_FIELD,
                PRIVATE_KEY_FIELD,
            )
            return null
        }
        log.info("Gallery links are signed for CloudFront with key {}", keyPairId)
        return CloudFrontSigner(keyPairId, CloudFrontSigner.parsePkcs8(pem))
    }

    private companion object {
        const val KEY_PAIR_ID_FIELD = "galleryKeyPairId"
        const val PRIVATE_KEY_FIELD = "galleryPrivateKey"
    }
}

/**
 * CloudFront's canned-policy signed URL: an RSA-SHA1 signature of the policy below, in CloudFront's
 * URL-safe base64 (`+` → `-`, `=` → `_`, `/` → `~`), with the expiry and the public key's id.
 */
class CloudFrontSigner(private val keyPairId: String, private val privateKey: PrivateKey) {

    fun sign(url: String, expiresEpochSeconds: Long): String {
        val condition = """{"DateLessThan":{"AWS:EpochTime":$expiresEpochSeconds}}"""
        val policy = """{"Statement":[{"Resource":"$url","Condition":$condition}]}"""
        val signature = Signature.getInstance("SHA1withRSA").run {
            initSign(privateKey)
            update(policy.toByteArray(Charsets.UTF_8))
            sign()
        }
        val encoded = Base64.getEncoder().encodeToString(signature)
            .replace('+', '-').replace('=', '_').replace('/', '~')
        val separator = if ('?' in url) '&' else '?'
        return "$url${separator}Expires=$expiresEpochSeconds&Signature=$encoded&Key-Pair-Id=$keyPairId"
    }

    companion object {
        /** An RSA key in PKCS#8 PEM (`-----BEGIN PRIVATE KEY-----`), as `openssl genpkey` writes it. */
        fun parsePkcs8(pem: String): PrivateKey {
            val body = pem.lines().filterNot { it.startsWith("-----") }.joinToString("").trim()
            return KeyFactory.getInstance("RSA").generatePrivate(PKCS8EncodedKeySpec(Base64.getDecoder().decode(body)))
        }
    }
}
