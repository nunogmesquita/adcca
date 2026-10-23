import DOMPurify from "dompurify";

interface HtmlContentProps {
	html: string;
	className?: string;
}

export function HtmlContent({ html, className = "" }: Readonly<HtmlContentProps>) {
	const fragment = DOMPurify.sanitize(html, {
		RETURN_DOM_FRAGMENT: true,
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
	// A link that opens a new tab must not hand that tab a handle on this page (reverse tabnabbing).
	for (const link of fragment.querySelectorAll("a[target]")) {
		link.setAttribute("rel", "noopener noreferrer");
	}
	const container = document.createElement("div");
	container.appendChild(fragment);
	const sanitized = container.innerHTML;

	return (
		<div
			className={`prose-content ${className}`.trim()}
			// biome-ignore lint/security/noDangerouslySetInnerHtml: content is sanitized by DOMPurify with a strict allowlist
			dangerouslySetInnerHTML={{ __html: sanitized }}
		/>
	);
}
