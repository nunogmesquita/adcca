package pt.adcca.service

/** The first bytes of real files of each type, for tests that confirm uploads. */
object FileSamples {
    val PDF = "%PDF-1.7\n".toByteArray(Charsets.US_ASCII)
    val JPEG = bytes(0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46)
    val PNG = bytes(0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A)
    val MP4 = bytes(0x00, 0x00, 0x00, 0x18) + "ftypisom".toByteArray(Charsets.US_ASCII)
    val HTML = "<!DOCTYPE html><script>alert(1)</script>".toByteArray(Charsets.US_ASCII)

    /** A valid start for the file stored at [key], going by the extension the upload gave it. */
    fun headOf(key: String): ByteArray = when (key.substringAfterLast('.').lowercase()) {
        "pdf" -> PDF
        "png" -> PNG
        "mp4", "mov" -> MP4
        else -> JPEG
    }

    private fun bytes(vararg values: Int) = ByteArray(values.size) { values[it].toByte() }
}
