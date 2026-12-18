import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AvailabilityBadge } from "./AvailabilityBadge";

afterEach(cleanup);

describe("AvailabilityBadge", () => {
	it("reads available with no injury", () => {
		render(<AvailabilityBadge injury={null} />);
		expect(screen.getByText("Disponível")).toBeInTheDocument();
	});

	it("shows the stage of the way back", () => {
		render(<AvailabilityBadge injury={{ stage: 4 }} />);
		expect(screen.getByText("Em recuperação")).toBeInTheDocument();
	});

	it("says only unavailable without consent", () => {
		render(<AvailabilityBadge injury={{ stage: null }} />);
		expect(screen.getByText("Indisponível")).toBeInTheDocument();
	});
});
