package pt.adcca.service

import org.thymeleaf.spring6.SpringTemplateEngine
import org.thymeleaf.templatemode.TemplateMode
import org.thymeleaf.templateresolver.ClassLoaderTemplateResolver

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
        assocAddress = "Rua do Instituto Nun'Alvres, Caldas da Saúde, 4780-035, Areias",
        assocEmail = "info@adcca.pt",
        assocWebsite = "www.adcca.pt",
    )
}
