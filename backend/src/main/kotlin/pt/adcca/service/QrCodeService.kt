package pt.adcca.service

import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.qrcode.QRCodeWriter
import java.awt.image.BufferedImage
import java.io.ByteArrayOutputStream
import java.util.Base64
import javax.imageio.ImageIO
import org.springframework.stereotype.Service

/** Renders text (here: a payment link) as a QR code. */
@Service
class QrCodeService {

    /** The QR code for [content] as PNG bytes, [size] pixels square. */
    fun png(content: String, size: Int = DEFAULT_SIZE): ByteArray {
        val matrix = QRCodeWriter().encode(
            content,
            BarcodeFormat.QR_CODE,
            size,
            size,
            mapOf(EncodeHintType.MARGIN to QUIET_ZONE_MODULES, EncodeHintType.CHARACTER_SET to "UTF-8"),
        )
        val image = BufferedImage(matrix.width, matrix.height, BufferedImage.TYPE_INT_RGB)
        for (x in 0 until matrix.width) {
            for (y in 0 until matrix.height) {
                image.setRGB(x, y, if (matrix.get(x, y)) BLACK else WHITE)
            }
        }
        return ByteArrayOutputStream().use { out ->
            ImageIO.write(image, "PNG", out)
            out.toByteArray()
        }
    }

    /** [png] as a `data:` URI, for embedding in the PDF template without a file lookup. */
    fun pngDataUri(content: String, size: Int = DEFAULT_SIZE): String =
        "data:image/png;base64,${Base64.getEncoder().encodeToString(png(content, size))}"

    private companion object {
        const val DEFAULT_SIZE = 240
        const val QUIET_ZONE_MODULES = 1
        const val BLACK = 0x000000
        const val WHITE = 0xFFFFFF
    }
}
