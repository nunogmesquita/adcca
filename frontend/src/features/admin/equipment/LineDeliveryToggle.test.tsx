import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LineDeliveryToggle } from "./LineDeliveryToggle";

afterEach(cleanup);

describe("LineDeliveryToggle", () => {
	it("shows the day a delivered line was handed over", () => {
		render(
			<LineDeliveryToggle name="Camisola" delivered deliveredOn="2026-12-03" onChange={vi.fn()} />,
		);
		expect(screen.getByRole("checkbox", { name: "Entregue: Camisola" })).toBeChecked();
		expect(screen.getByText("a 03/12/2026")).toBeInTheDocument();
	});

	it("shows no date for a line delivered before dates were kept", () => {
		render(<LineDeliveryToggle name="Camisola" delivered deliveredOn={null} onChange={vi.fn()} />);
		expect(screen.queryByText(/^a /)).not.toBeInTheDocument();
	});

	it("reports a tick and stays still when disabled", async () => {
		const onChange = vi.fn();
		const { rerender } = render(
			<LineDeliveryToggle name="Meias" delivered={false} deliveredOn={null} onChange={onChange} />,
		);
		await userEvent.click(screen.getByRole("checkbox"));
		expect(onChange).toHaveBeenCalledWith(true);

		rerender(
			<LineDeliveryToggle
				name="Meias"
				delivered={false}
				deliveredOn={null}
				disabled
				onChange={onChange}
			/>,
		);
		expect(screen.getByRole("checkbox")).toBeDisabled();
	});
});
