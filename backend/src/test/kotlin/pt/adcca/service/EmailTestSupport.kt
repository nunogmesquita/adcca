package pt.adcca.service

import org.thymeleaf.spring6.SpringTemplateEngine
import org.thymeleaf.templatemode.TemplateMode
import org.thymeleaf.templateresolver.ClassLoaderTemplateResolver
import pt.adcca.config.AssociationProperties

/**
 * Builds an [EmailRenderer] over the real classpath templates, resolved the same way as Spring
 * Boot's Thymeleaf auto-configuration (classpath:templates/, .html, HTML mode, UTF-8).
 */
fun testEmailRenderer(): EmailRenderer {
    val engine = SpringTemplateEngine().apply {
        setTemplateResolver(
            ClassLoaderTemplateResolver().apply {
                prefix = "templates/"
                suffix = ".html"
                templateMode = TemplateMode.HTML
                characterEncoding = "UTF-8"
            },
        )
    }
    return EmailRenderer(
        templateEngine = engine,
        assetBaseUrl = "https://assets.example.com/",
        association = AssociationProperties(
            address = "Rua do Instituto Nun'Alvres, 54, Caldas da Saúde, 4780-035 Areias",
            nif = "509848206",
            email = "info@adcca.pt",
            phone = "",
            website = "www.adcca.pt",
        ),
    )
}
