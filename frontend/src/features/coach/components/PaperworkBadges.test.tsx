import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PaperworkBadges } from "./PaperworkBadges";

afterEach(cleanup);

describe("PaperworkBadges", () => {
	it("warns about an EMD not done or unsigned, and a Modelo 2 not handed in", () => {
		render(<PaperworkBadges emd="UNSIGNED" modelo2="PENDING" />);
		expect(screen.getByText("EMD sem assinatura")).toBeInTheDocument();
		expect(screen.getByText("Modelo 2 em falta")).toBeInTheDocument();
	});

	it("shows nothing while all is in order, or for sports without them", () => {
		const { container } = render(<PaperworkBadges emd="DONE" modelo2="DELIVERED" />);
		expect(container).toBeEmptyDOMElement();
		cleanup();
		const none = render(<PaperworkBadges emd={null} modelo2={null} />);
		expect(none.container).toBeEmptyDOMElement();
	});
});
