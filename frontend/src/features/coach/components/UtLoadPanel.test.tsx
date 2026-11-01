import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UtLoadPanel } from "./UtLoadPanel";

afterEach(cleanup);

describe("UtLoadPanel", () => {
	it("shows the planned load and reports changes", async () => {
		const onChange = vi.fn();
		render(<UtLoadPanel rpe="6" minutes="90" emphasis="" onChange={onChange} />);
		expect(screen.getByText("540 UA")).toBeTruthy();
		await userEvent.selectOptions(screen.getByRole("combobox"), "SPEED");
		expect(onChange).toHaveBeenCalledWith({ emphasis: "SPEED" });
	});
});
