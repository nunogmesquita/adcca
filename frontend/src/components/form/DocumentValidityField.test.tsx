import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DocumentValidityField } from "./DocumentValidityField";

vi.mock("@/hooks/useActiveSeason", () => ({
	useActiveSeason: () => ({ season: "2026/2027", endDate: "2099-07-31", loading: false }),
}));

afterEach(cleanup);

describe("DocumentValidityField", () => {
	it("passes the date, and says when the document is out of date", () => {
		const onChange = vi.fn();
		render(<DocumentValidityField value="2000-01-01" onChange={onChange} />);

		expect(screen.getByRole("status")).toHaveTextContent("já expirou");
		fireEvent.change(screen.getByLabelText("Validade do documento"), {
			target: { value: "2031-05-20" },
		});

		expect(onChange).toHaveBeenCalledWith("2031-05-20");
	});

	it("only shows the date when not editing", () => {
		render(<DocumentValidityField value="2000-01-01" onChange={vi.fn()} editing={false} />);

		expect(screen.getByText("01/01/2000")).toBeInTheDocument();
		expect(screen.queryByRole("status")).toBeNull();
	});
});
