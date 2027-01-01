package pt.adcca.controller

import ch.qos.logback.classic.Logger
import ch.qos.logback.classic.spi.ILoggingEvent
import ch.qos.logback.core.read.ListAppender
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import pt.adcca.IntegrationTestBase
import pt.adcca.service.CspReportService

class CspReportControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    private val logger = LoggerFactory.getLogger(CspReportService::class.java) as Logger
    private val appender = ListAppender<ILoggingEvent>()

    @BeforeEach
    fun listen() {
        appender.start()
        logger.addAppender(appender)
    }

    @AfterEach
    fun stop() {
        logger.detachAppender(appender)
    }

    private fun post(type: String, body: String) = mockMvc.post("/api/v1/csp-reports") {
        contentType = org.springframework.http.MediaType.parseMediaType(type)
        content = body
    }

    private fun lines() = appender.list.map { it.formattedMessage }

    @Test
    fun `logs a report-uri violation without the page's query`() {
        post(
            "application/csp-report",
            """{"csp-report":{"document-uri":"https://adcca.pt/inscricoes?email=a@b.pt",
            "violated-directive":"script-src-elem","effective-directive":"script-src-elem",
            "blocked-uri":"https://evil.example/x.js","source-file":"https://adcca.pt/assets/app.js",
            "line-number":12,"disposition":"report"}}""",
        ).andExpect { status { isNoContent() } }

        assertThat(lines()).singleElement().satisfies({ line ->
            assertThat(line).startsWith("CSP_VIOLATION script-src-elem blocked=https://evil.example/x.js")
            assertThat(line).contains("page=https://adcca.pt/inscricoes,")
            assertThat(line).contains("source=https://adcca.pt/assets/app.js:12, disposition=report")
            assertThat(line).doesNotContain("a@b.pt")
        })
    }

    @Test
    fun `logs each csp violation of a Reporting API batch, and nothing else`() {
        post(
            "application/reports+json",
            """[{"type":"csp-violation","body":{"documentURL":"https://adcca.pt/","effectiveDirective":"img-src",
            "blockedURL":"https://cdn.example/a.png","disposition":"report"}},
            {"type":"deprecation","body":{"id":"x"}}]""",
        ).andExpect { status { isNoContent() } }

        assertThat(lines()).singleElement().satisfies({ line ->
            assertThat(line).startsWith("CSP_VIOLATION img-src blocked=https://cdn.example/a.png")
        })
    }

    @Test
    fun `a report with odd or missing fields still gets its line`() {
        post(
            "application/reports+json",
            """[{"type":{"not":"a text"},"body":{}},{"body":{}},{"type":"csp-violation"},
            {"type":"csp-violation","body":{"effectiveDirective":"font-src","blockedURL":{"not":"a text"}}}]""",
        ).andExpect { status { isNoContent() } }

        assertThat(lines()).singleElement().satisfies({ line ->
            assertThat(line).startsWith("CSP_VIOLATION font-src blocked=- (page=-, source=-:-, disposition=-")
        })
    }

    @Test
    fun `ignores a body that is not a report`() {
        post("application/json", "not json").andExpect { status { isNoContent() } }
        post("application/json", """{"hello":"world"}""").andExpect { status { isNoContent() } }

        assertThat(lines()).isEmpty()
    }

    @Test
    fun `is not readable, only writable`() {
        mockMvc.get("/api/v1/csp-reports").andExpect { status { is4xxClientError() } }
    }
}
