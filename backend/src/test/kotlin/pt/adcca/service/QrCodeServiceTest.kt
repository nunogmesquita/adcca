package pt.adcca.service

import com.google.zxing.BinaryBitmap
import com.google.zxing.client.j2se.BufferedImageLuminanceSource
import com.google.zxing.common.HybridBinarizer
import com.google.zxing.qrcode.QRCodeReader
import java.io.ByteArrayInputStream
import javax.imageio.ImageIO
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class QrCodeServiceTest {

    private val service = QrCodeService()

    @Test
    fun `the png decodes back to the original link`() {
        val link = "https://pinpay.pt/KqfgyoYz5X"

        val image = ImageIO.read(ByteArrayInputStream(service.png(link)))

        assertEquals(240, image.width)
        assertEquals(240, image.height)
        val decoded = QRCodeReader().decode(BinaryBitmap(HybridBinarizer(BufferedImageLuminanceSource(image))))
        assertEquals(link, decoded.text)
    }

    @Test
    fun `the data uri is a png`() {
        assertTrue(service.pngDataUri("https://pinpay.pt/x").startsWith("data:image/png;base64,"))
    }
}
