import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PickupLinesDialog } from "./PickupLinesDialog";

afterEach(cleanup);

const lines = [
	{ index: 0, label: "Camisola, M" },
	{ index: 2, label: "2× Meias" },
];

describe("PickupLinesDialog", () => {
	it("starts with every line chosen", async () => {
		const onConfirm = vi.fn();
		render(<PickupLinesDialog open lines={lines} onConfirm={onConfirm} onCancel={vi.fn()} />);
		await userEvent.click(screen.getByRole("button", { name: "Enviar email" }));
		expect(onConfirm).toHaveBeenCalledWith([0, 2]);
	});

	it("sends only the lines left ticked, and nothing when none are", async () => {
		const onConfirm = vi.fn();
		render(<PickupLinesDialog open lines={lines} onConfirm={onConfirm} onCancel={vi.fn()} />);
		await userEvent.click(screen.getByRole("checkbox", { name: "Camisola, M" }));
		await userEvent.click(screen.getByRole("button", { name: "Enviar email" }));
		expect(onConfirm).toHaveBeenLastCalledWith([2]);

		await userEvent.click(screen.getByRole("checkbox", { name: "2× Meias" }));
		onConfirm.mockClear();
		await userEvent.click(screen.getByRole("button", { name: "Enviar email" }));
		expect(onConfirm).not.toHaveBeenCalled();
	});
});
