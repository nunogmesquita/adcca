import DOMPurify from "dompurify";

const TEXT_ALIGNS = new Set(["left", "center", "right", "justify"]);

/** The editor writes alignment as an inline style; every other style property is dropped. */
function keepOnlyTextAlign(fragment: DocumentFragment) {
	for (const el of fragment.querySelectorAll<HTMLElement>("[style]")) {
		const align = el.style.textAlign;
		el.removeAttribute("style");
		if (TEXT_ALIGNS.has(align)) el.style.textAlign = align;
	}
}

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
		ALLOWED_ATTR: ["href", "target", "rel", "style"],
	});
	// No DOM to sanitize in (DOMPurify returns null): show nothing rather than unsanitized HTML.
	const sanitized = fragment ? serialize(fragment) : "";

	return (
		<div
			className={`prose-content ${className}`.trim()}
			// biome-ignore lint/security/noDangerouslySetInnerHtml: content is sanitized by DOMPurify with a strict allowlist
			dangerouslySetInnerHTML={{ __html: sanitized }}
		/>
	);
}

/** The sanitized fragment as HTML, with alignment the only style left and safe new-tab links. */
function serialize(fragment: DocumentFragment): string {
	keepOnlyTextAlign(fragment);
	// A link that opens a new tab must not hand that tab a handle on this page (reverse tabnabbing).
	for (const link of fragment.querySelectorAll("a[target]")) {
		link.setAttribute("rel", "noopener noreferrer");
	}
	const container = document.createElement("div");
	container.appendChild(fragment);
	return container.innerHTML;
}
