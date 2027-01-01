package pt.adcca.service.gallery

import java.net.URI
import java.security.KeyPairGenerator
import java.security.Signature
import java.time.Instant
import java.util.Base64
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever
import pt.adcca.config.GalleryProperties
import pt.adcca.config.StorageProperties
import pt.adcca.model.Document
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.service.StorageService

class GalleryMediaUrlsTest {

    private val keys = KeyPairGenerator.getInstance("RSA").apply { initialize(2048) }.generateKeyPair()
    private val pem = "-----BEGIN PRIVATE KEY-----\n" +
        Base64.getMimeEncoder().encodeToString(keys.private.encoded) + "\n-----END PRIVATE KEY-----"

    @Test
    fun `a CloudFront link carries a canned-policy signature the public key verifies`() {
        val signer = CloudFrontSigner("K2ABC", CloudFrontSigner.parsePkcs8(pem))
        val url = "https://site.example/galeria-media/a/b.jpg"

        val signed = signer.sign(url, 1_800_000_000)

        val query = URI(signed).rawQuery.split("&").associate { it.substringBefore("=") to it.substringAfter("=") }
        assertEquals("1800000000", query["Expires"])
        assertEquals("K2ABC", query["Key-Pair-Id"])
        val raw = query.getValue("Signature").replace('-', '+').replace('_', '=').replace('~', '/')
        val policy = """{"Statement":[{"Resource":"$url","Condition":{"DateLessThan":{"AWS:EpochTime":1800000000}}}]}"""
        val ok = Signature.getInstance("SHA1withRSA").run {
            initVerify(keys.public)
            update(policy.toByteArray())
            verify(Base64.getDecoder().decode(raw))
        }
        assertTrue(ok)
    }

    @Test
    fun `the secret gives the key to sign with, once both its fields are there`() {
        val urls = GalleryMediaUrls(GalleryProperties(), mock(), StorageProperties())
        val key = pem.lines().joinToString("\\n") { it.trim() }
        val url = "https://site.example/galeria-media/a/b.jpg"

        val signer = urls.signerFrom("s", """{"other":{},"galleryKeyPairId":"K2ABC","galleryPrivateKey":"$key"}""")

        assertEquals(CloudFrontSigner("K2ABC", keys.private).sign(url, 1), signer?.sign(url, 1))
        assertNull(urls.signerFrom("s", """{"galleryKeyPairId":"K2ABC"}"""))
        assertNull(urls.signerFrom("s", """{"galleryKeyPairId":"","galleryPrivateKey":"$key"}"""))
    }

    @Test
    fun `links keep the same expiry within a window, so browsers reuse the files`() {
        val urls = GalleryMediaUrls(GalleryProperties(linkWindowHours = 6), mock(), StorageProperties())
        val start = Instant.parse("2026-11-15T06:00:00Z")
        val sixHours = 6 * 3600L
        assertEquals(urls.windowEnd(start), urls.windowEnd(start.plusSeconds(sixHours - 1)))
        assertEquals(start.epochSecond + 2 * sixHours, urls.windowEnd(start))
    }

    @Test
    fun `without CloudFront the links are presigned S3 and skip unconfirmed files`() {
        val storage = mock<StorageService>()
        whenever(storage.generatePresignedDownloadUrl(any(), any())).thenReturn(URI("https://s3.test/x").toURL())
        val urls = GalleryMediaUrls(GalleryProperties(), storage, StorageProperties())
        val active = document(DocumentStatus.ACTIVE)
        val pending = document(DocumentStatus.PENDING)

        assertEquals(mapOf(active.id to "https://s3.test/x"), urls.urls(listOf(active, pending)))
    }

    private fun document(status: DocumentStatus) = Document(
        entityType = EntityType.GALLERY_ALBUM,
        entityId = UUID.randomUUID(),
        docType = DocumentType.GALLERY_MEDIA,
        fileName = "a.jpg",
        contentType = "image/jpeg",
        s3Key = "galeria-media/x/${UUID.randomUUID()}.jpg",
        status = status,
    ).apply { id = UUID.randomUUID() }
}
