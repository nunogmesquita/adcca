import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FormatChoice } from "./FormatChoice";

afterEach(cleanup);

describe("FormatChoice", () => {
	it("offers CSV and PDF, with the current one chosen", async () => {
		const onChange = vi.fn();
		render(<FormatChoice value="csv" onChange={onChange} />);

		expect(screen.getByRole("group", { name: "Formato" })).toBeInTheDocument();
		expect(screen.getByRole("radio", { name: "CSV" })).toBeChecked();
		await userEvent.click(screen.getByRole("radio", { name: "PDF" }));

		expect(onChange).toHaveBeenCalledWith("pdf");
	});
});
