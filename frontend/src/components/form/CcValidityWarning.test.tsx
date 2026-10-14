import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CcValidityWarning } from "./CcValidityWarning";

vi.mock("@/hooks/useActiveSeason", () => ({
	useActiveSeason: () => ({ season: "2026/2027", endDate: "2099-07-31", loading: false }),
}));

afterEach(cleanup);

describe("CcValidityWarning", () => {
	it("warns about an expired CC", () => {
		render(<CcValidityWarning ccValidity="2000-01-01" />);
		expect(screen.getByRole("status")).toHaveTextContent("já expirou");
	});

	it("warns when the CC expires before the season ends", () => {
		render(<CcValidityWarning ccValidity="2099-03-01" />);
		expect(screen.getByRole("status")).toHaveTextContent(
			"expira antes do fim da época (31/07/2099)",
		);
	});

	it("renders nothing for a CC valid all season", () => {
		render(<CcValidityWarning ccValidity="2100-01-01" />);
		expect(screen.queryByRole("status")).not.toBeInTheDocument();
	});
});
