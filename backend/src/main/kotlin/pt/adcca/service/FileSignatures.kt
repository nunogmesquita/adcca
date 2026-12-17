package pt.adcca.service

/**
 * Whether a stored file's first bytes are what its declared content type says it is. The type is
 * chosen by the uploader and signed into the presigned PUT, but the bytes are theirs; this catches,
 * say, an HTML page or a program sent as "image/png" before the upload is confirmed.
 */
object FileSignatures {

    /** How many first bytes [matches] needs: a PDF's header may sit anywhere in its first 1 KB. */
    const val HEAD_BYTES = 1024

    fun matches(contentType: String, head: ByteArray): Boolean =
        when (contentType.lowercase().substringBefore(';').trim()) {
            "application/pdf" -> head.indexOf(PDF) >= 0
            // Any picture for any picture type: a PNG saved as "foto.jpg" is still a photo, and
            // browsers show images by their bytes.
            "image/jpeg", "image/jpg", "image/png", "image/gif", "image/webp" -> isPicture(head)
            "video/webm" -> head.startsWith(EBML)
            // ISO media (MP4, QuickTime, HEIC) opens with a box; old QuickTime files may not start with ftyp.
            "video/mp4", "video/quicktime", "image/heic" -> ISO_BOXES.any { head.startsWith(it, at = 4) }
            else -> false
        }

    private fun isPicture(head: ByteArray): Boolean =
        head.startsWith(JPEG) || head.startsWith(PNG) || head.startsWith(GIF87) || head.startsWith(GIF89) ||
            (head.startsWith(RIFF) && head.startsWith(WEBP, at = 8))

    private fun ByteArray.startsWith(prefix: ByteArray, at: Int = 0): Boolean =
        size >= at + prefix.size && prefix.indices.all { this[at + it] == prefix[it] }

    private fun ByteArray.indexOf(part: ByteArray): Int =
        (0..size - part.size).firstOrNull { startsWith(part, it) } ?: -1

    /** Bytes written as hex, e.g. "FFD8FF". */
    private fun hex(value: String): ByteArray = value.chunked(2).map { it.toInt(radix = 16).toByte() }.toByteArray()

    private val PDF = "%PDF-".toByteArray(Charsets.US_ASCII)
    private val JPEG = hex("FFD8FF")
    private val PNG = hex("89504E470D0A1A0A")
    private val GIF87 = "GIF87a".toByteArray(Charsets.US_ASCII)
    private val GIF89 = "GIF89a".toByteArray(Charsets.US_ASCII)
    private val RIFF = "RIFF".toByteArray(Charsets.US_ASCII)
    private val WEBP = "WEBP".toByteArray(Charsets.US_ASCII)
    private val EBML = hex("1A45DFA3")
    private val ISO_BOXES = listOf("ftyp", "moov", "mdat", "wide", "free", "skip").map {
        it.toByteArray(Charsets.US_ASCII)
    }
}
