package pt.adcca.service

import java.net.URI
import java.time.Duration
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.argThat
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.config.StorageProperties
import software.amazon.awssdk.core.sync.RequestBody
import software.amazon.awssdk.services.s3.S3Client
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest
import software.amazon.awssdk.services.s3.model.DeleteObjectResponse
import software.amazon.awssdk.services.s3.model.HeadObjectRequest
import software.amazon.awssdk.services.s3.model.HeadObjectResponse
import software.amazon.awssdk.services.s3.model.NoSuchKeyException
import software.amazon.awssdk.services.s3.model.PutObjectRequest
import software.amazon.awssdk.services.s3.model.PutObjectResponse
import software.amazon.awssdk.services.s3.presigner.S3Presigner
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest
import software.amazon.awssdk.services.s3.presigner.model.PresignedGetObjectRequest
import software.amazon.awssdk.services.s3.presigner.model.PresignedPutObjectRequest
import software.amazon.awssdk.services.s3.presigner.model.PutObjectPresignRequest

@ExtendWith(MockitoExtension::class)
class S3StorageServiceTest {

    @Mock
    private lateinit var s3Client: S3Client

    @Mock
    private lateinit var s3Presigner: S3Presigner

    @Mock
    private lateinit var storageProperties: StorageProperties

    @InjectMocks
    private lateinit var service: S3StorageService

    @Test
    fun `generatePresignedUploadUrl returns URL from presigner`() {
        // Given
        val expectedUrl = URI("https://s3.example.com/upload").toURL()
        val presignedRequest = mockPresignedPutRequest(expectedUrl)
        whenever(storageProperties.bucketName).thenReturn("test-bucket")
        whenever(s3Presigner.presignPutObject(any<PutObjectPresignRequest>())).thenReturn(presignedRequest)

        // When
        val result = service.generatePresignedUploadUrl(
            key = "documents/ATHLETE/123/PHOTO/file.jpg",
            contentType = "image/jpeg",
            contentLength = 2048,
            expiry = Duration.ofMinutes(15),
        )

        // Then
        assertNotNull(result)
        assertTrue(result.toString().contains("s3.example.com"))
        // The declared size is signed into the URL, so S3 rejects a larger upload.
        val captor = argumentCaptor<PutObjectPresignRequest>()
        verify(s3Presigner).presignPutObject(captor.capture())
        assertEquals(2048L, captor.firstValue.putObjectRequest().contentLength())
    }

    @Test
    fun `generatePresignedDownloadUrl returns URL from presigner`() {
        // Given
        val expectedUrl = URI("https://s3.example.com/download").toURL()
        val presignedRequest = mockPresignedGetRequest(expectedUrl)
        whenever(storageProperties.bucketName).thenReturn("test-bucket")
        whenever(s3Presigner.presignGetObject(any<GetObjectPresignRequest>())).thenReturn(presignedRequest)

        // When
        val result = service.generatePresignedDownloadUrl(
            key = "documents/ATHLETE/123/PHOTO/file.jpg",
            expiry = Duration.ofMinutes(15),
        )

        // Then
        assertNotNull(result)
        assertTrue(result.toString().contains("s3.example.com"))
    }

    @Test
    fun `objectExists returns true when object found`() {
        // Given
        whenever(storageProperties.bucketName).thenReturn("test-bucket")
        whenever(s3Client.headObject(any<HeadObjectRequest>()))
            .thenReturn(HeadObjectResponse.builder().build())

        // When
        val result = service.objectExists("documents/ATHLETE/123/PHOTO/file.jpg")

        // Then
        assertTrue(result)
    }

    @Test
    fun `objectExists returns false when NoSuchKeyException`() {
        // Given
        whenever(storageProperties.bucketName).thenReturn("test-bucket")
        whenever(s3Client.headObject(any<HeadObjectRequest>()))
            .thenThrow(NoSuchKeyException.builder().message("Not found").build())

        // When
        val result = service.objectExists("documents/ATHLETE/123/PHOTO/missing.jpg")

        // Then
        assertFalse(result)
    }

    @Test
    fun `deleteObject calls s3Client deleteObject`() {
        // Given
        whenever(storageProperties.bucketName).thenReturn("test-bucket")
        whenever(s3Client.deleteObject(any<DeleteObjectRequest>()))
            .thenReturn(DeleteObjectResponse.builder().build())

        // When
        service.deleteObject("documents/ATHLETE/123/PHOTO/file.jpg")

        // Then
        verify(s3Client).deleteObject(any<DeleteObjectRequest>())
    }

    @Test
    fun `putObject uploads the bytes with the given key and content type`() {
        // Given
        whenever(storageProperties.bucketName).thenReturn("test-bucket")
        whenever(s3Client.putObject(any<PutObjectRequest>(), any<RequestBody>()))
            .thenReturn(PutObjectResponse.builder().build())

        // When
        service.putObject("documents/EQUIPMENT_ITEM/1/EQUIPMENT_IMAGE/a.jpg", "image/jpeg", byteArrayOf(1, 2))

        // Then
        verify(s3Client).putObject(
            argThat<PutObjectRequest> {
                bucket() == "test-bucket" &&
                    key() == "documents/EQUIPMENT_ITEM/1/EQUIPMENT_IMAGE/a.jpg" &&
                    contentType() == "image/jpeg"
            },
            any<RequestBody>(),
        )
    }

    private fun mockPresignedPutRequest(url: java.net.URL): PresignedPutObjectRequest {
        val mock = org.mockito.Mockito.mock(PresignedPutObjectRequest::class.java)
        whenever(mock.url()).thenReturn(url)
        return mock
    }

    private fun mockPresignedGetRequest(url: java.net.URL): PresignedGetObjectRequest {
        val mock = org.mockito.Mockito.mock(PresignedGetObjectRequest::class.java)
        whenever(mock.url()).thenReturn(url)
        return mock
    }
}
