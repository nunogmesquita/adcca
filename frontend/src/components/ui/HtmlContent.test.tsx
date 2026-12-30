import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { HtmlContent } from "./HtmlContent";

afterEach(cleanup);

describe("HtmlContent", () => {
	it("renders safe HTML elements correctly", () => {
		const html =
			"<h2>Title</h2><p>Hello <strong>world</strong></p><ul><li>Item 1</li><li>Item 2</li></ul>";
		render(<HtmlContent html={html} />);

		expect(screen.getByText("Title")).toBeInTheDocument();
		expect(screen.getByText("world")).toBeInTheDocument();
		expect(screen.getByText("Item 1")).toBeInTheDocument();
		expect(screen.getByText("Item 2")).toBeInTheDocument();
	});

	it("strips script tags (XSS prevention)", () => {
		const html = '<p>Safe text</p><script>alert("xss")</script>';
		const { container } = render(<HtmlContent html={html} />);

		expect(screen.getByText("Safe text")).toBeInTheDocument();
		expect(container.querySelector("script")).toBeNull();
		expect(container.innerHTML).not.toContain("alert");
	});

	it("strips event handler attributes (XSS prevention)", () => {
		const html = '<p onerror="alert(1)" onmouseover="alert(2)">Text</p>';
		const { container } = render(<HtmlContent html={html} />);

		expect(screen.getByText("Text")).toBeInTheDocument();
		expect(container.innerHTML).not.toContain("onerror");
		expect(container.innerHTML).not.toContain("onmouseover");
	});

	it("strips img tags (not in allowed list)", () => {
		const html = '<p>Text</p><img src="x" onerror="alert(1)" />';
		const { container } = render(<HtmlContent html={html} />);

		expect(screen.getByText("Text")).toBeInTheDocument();
		expect(container.querySelector("img")).toBeNull();
	});

	it("preserves links with href but strips disallowed attributes", () => {
		const html = '<a href="https://example.com" onclick="alert(1)">Link</a>';
		const { container } = render(<HtmlContent html={html} />);

		const link = screen.getByText("Link");
		expect(link).toBeInTheDocument();
		expect(link.getAttribute("href")).toBe("https://example.com");
		expect(container.innerHTML).not.toContain("onclick");
	});

	it("applies prose-content class and custom className", () => {
		const { container } = render(<HtmlContent html="<p>Hello</p>" className="extra-class" />);

		const wrapper = container.firstElementChild;
		expect(wrapper?.classList.contains("prose-content")).toBe(true);
		expect(wrapper?.classList.contains("extra-class")).toBe(true);
	});

	it("applies prose-content class without extra space when no className", () => {
		const { container } = render(<HtmlContent html="<p>Hello</p>" />);

		const wrapper = container.firstElementChild;
		expect(wrapper?.getAttribute("class")).toBe("prose-content");
	});

	it("adds rel=noopener to links that open a new tab", () => {
		const { container } = render(
			<HtmlContent html='<a href="https://adcca.pt" target="_blank" rel="opener">site</a><a href="https://x.pt">same tab</a>' />,
		);

		const [newTab, sameTab] = container.querySelectorAll("a");
		expect(newTab!.getAttribute("rel")).toBe("noopener noreferrer");
		expect(sameTab!.hasAttribute("rel")).toBe(false);
	});

	it("still strips javascript: links", () => {
		const { container } = render(<HtmlContent html='<a href="javascript:alert(1)">x</a>' />);

		expect(container.querySelector("a")?.getAttribute("href")).toBeNull();
	});

	it("keeps text alignment from the editor", () => {
		const { container } = render(<HtmlContent html='<p style="text-align: center">Centred</p>' />);

		expect(container.querySelector("p")?.style.textAlign).toBe("center");
	});

	it("drops every other inline style", () => {
		const html =
			'<p style="color: red; text-align: justify; background: url(x)">Text</p><p style="color: blue">Plain</p>';
		const { container } = render(<HtmlContent html={html} />);

		const [first, second] = container.querySelectorAll("p");
		expect(first!.getAttribute("style")).toBe("text-align: justify;");
		expect(second!.hasAttribute("style")).toBe(false);
	});
});
