package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Embeddable
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

/** A blank in an ofício, written as {{key}} in its text and filled in on each document. */
data class LetterField(
    val key: String = "",
    val label: String = "",
    val type: LetterFieldType = LetterFieldType.TEXT,
)

enum class LetterFieldType { TEXT, DATE, LONG_TEXT }

/**
 * What an ofício says and which of its blocks are printed. Shared by templates and documents:
 * a document copies its template's content when it is created.
 */
@Embeddable
class LetterContent(

    @Column(length = 300)
    var subject: String? = null,

    @Column(columnDefinition = "text")
    var recipient: String? = null,

    /** Sanitised editor HTML. */
    @Column(name = "body_html", nullable = false, columnDefinition = "text")
    var bodyHtml: String = "",

    @Column(length = 300)
    var closing: String? = null,

    /** Who signs this template or document; with neither name nor role, no signature block. */
    @Column(name = "signer_name", length = 200)
    var signerName: String? = null,

    @Column(name = "signer_role", length = 200)
    var signerRole: String? = null,

    @Column(name = "show_recipient", nullable = false)
    var showRecipient: Boolean = true,

    @Column(name = "show_date", nullable = false)
    var showDate: Boolean = true,

    @Column(name = "show_subject", nullable = false)
    var showSubject: Boolean = true,

    @Column(name = "show_closing", nullable = false)
    var showClosing: Boolean = true,

    @Column(name = "show_signature", nullable = false)
    var showSignature: Boolean = true,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb", nullable = false)
    var fields: List<LetterField> = emptyList(),
) {
    fun copy() = LetterContent(
        subject, recipient, bodyHtml, closing, signerName, signerRole,
        showRecipient, showDate, showSubject, showClosing, showSignature, fields.toList(),
    )
}
