import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AvailabilityBadge } from "./AvailabilityBadge";

afterEach(cleanup);

describe("AvailabilityBadge", () => {
	it("reads available with no injury, and injured with one", () => {
		const { rerender } = render(<AvailabilityBadge injury={null} />);
		expect(screen.getByText("Disponível")).toBeInTheDocument();
		rerender(<AvailabilityBadge injury={{ startedOn: "2026-10-10", note: null }} />);
		expect(screen.getByText("Lesionado")).toBeInTheDocument();
	});
});
