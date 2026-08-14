import DOMPurify from "dompurify";

interface HtmlContentProps {
	html: string;
	className?: string;
}

export function HtmlContent({ html, className = "" }: Readonly<HtmlContentProps>) {
	const sanitized = DOMPurify.sanitize(html, {
		ALLOWED_TAGS: [
			"h1",
			"h2",
			"h3",
			"h4",
			"h5",
			"h6",
			"p",
			"br",
			"strong",
			"b",
			"em",
			"i",
			"u",
			"a",
			"ul",
			"ol",
			"li",
			"blockquote",
			"hr",
		],
		ALLOWED_ATTR: ["href", "target", "rel"],
	});

	return (
		<div
			className={`prose-content ${className}`.trim()}
			// biome-ignore lint/security/noDangerouslySetInnerHtml: content is sanitized by DOMPurify with a strict allowlist
			dangerouslySetInnerHTML={{ __html: sanitized }}
		/>
	);
}
