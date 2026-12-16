package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class FileSignaturesTest {

    private fun ascii(value: String) = value.toByteArray(Charsets.US_ASCII)

    @Test
    fun `each allowed type is recognised by its first bytes`() {
        assertTrue(FileSignatures.matches("application/pdf", FileSamples.PDF))
        assertTrue(FileSignatures.matches("image/jpeg", FileSamples.JPEG))
        assertTrue(FileSignatures.matches("image/jpg", FileSamples.JPEG))
        assertTrue(FileSignatures.matches("image/png", FileSamples.PNG))
        assertTrue(FileSignatures.matches("image/gif", ascii("GIF89a....")))
        assertTrue(FileSignatures.matches("image/webp", ascii("RIFF\u0000\u0000\u0000\u0000WEBPVP8 ")))
        assertTrue(FileSignatures.matches("video/mp4", FileSamples.MP4))
        assertTrue(FileSignatures.matches("video/quicktime", ascii("\u0000\u0000\u0000\u0008wide")))
        assertTrue(FileSignatures.matches("image/heic", ascii("\u0000\u0000\u0000\u0018ftypheic")))
        assertTrue(FileSignatures.matches("video/webm", byteArrayOf(0x1A, 0x45, 0xDF.toByte(), 0xA3.toByte())))
    }

    @Test
    fun `a PDF header after some leading bytes still counts, as readers accept it`() {
        assertTrue(FileSignatures.matches("application/pdf", ascii("\r\n\r\n%PDF-1.4")))
    }

    @Test
    fun `a picture passes under any picture type, as a PNG saved as foto_jpg is still a photo`() {
        assertTrue(FileSignatures.matches("image/jpeg", FileSamples.PNG))
        assertTrue(FileSignatures.matches("image/png", FileSamples.JPEG))
    }

    @Test
    fun `a parameter or capitals in the declared type change nothing`() {
        assertTrue(FileSignatures.matches("Image/JPEG; charset=binary", FileSamples.JPEG))
    }

    @Test
    fun `bytes of another kind are refused, whatever the declared type`() {
        assertFalse(FileSignatures.matches("image/png", FileSamples.HTML))
        assertFalse(FileSignatures.matches("application/pdf", FileSamples.JPEG))
        assertFalse(FileSignatures.matches("video/mp4", FileSamples.HTML))
        assertFalse(FileSignatures.matches("image/jpeg", ByteArray(0)))
        assertFalse(FileSignatures.matches("image/svg+xml", ascii("<svg/>")))
    }
}
