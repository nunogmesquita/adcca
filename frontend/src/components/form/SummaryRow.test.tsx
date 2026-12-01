import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SummaryRow } from "./SummaryRow";

afterEach(cleanup);

describe("SummaryRow", () => {
	it("shows the label and its value", () => {
		render(<SummaryRow label="Total" value="130,00 €" />);
		expect(screen.getByText("Total")).toBeInTheDocument();
		expect(screen.getByText("130,00 €")).toBeInTheDocument();
	});
});
