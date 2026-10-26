import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FormError } from "./FormError";

describe("FormError", () => {
	const scrollIntoView = vi.fn();

	afterEach(() => {
		scrollIntoView.mockReset();
		vi.restoreAllMocks();
	});

	it("renders nothing without a message", () => {
		const { container } = render(<FormError message={null} />);
		expect(container).toBeEmptyDOMElement();
	});

	it("announces the message and scrolls it into view", () => {
		Element.prototype.scrollIntoView = scrollIntoView;
		render(<FormError message="Modalidade desconhecida: X" />);
		expect(screen.getByRole("alert")).toHaveTextContent("Modalidade desconhecida: X");
		expect(scrollIntoView).toHaveBeenCalledOnce();
	});

	it("scrolls again when the message changes", () => {
		Element.prototype.scrollIntoView = scrollIntoView;
		const { rerender } = render(<FormError message="Primeiro" />);
		rerender(<FormError message="Segundo" />);
		expect(scrollIntoView).toHaveBeenCalledTimes(2);
	});
});
