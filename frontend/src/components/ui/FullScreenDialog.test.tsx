import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FullScreenDialog } from "./FullScreenDialog";

afterEach(() => cleanup());

describe("FullScreenDialog", () => {
	it("is a dialog named by its title without adding a heading", () => {
		render(
			<FullScreenDialog title="Caderno" onEscape={vi.fn()}>
				<h1>Capa</h1>
			</FullScreenDialog>,
		);

		expect(screen.getByRole("dialog", { name: "Caderno" })).toBeInTheDocument();
		expect(screen.getAllByRole("heading")).toHaveLength(1);
	});

	it("hands Escape to the caller and keeps Tab inside", async () => {
		const onEscape = vi.fn();
		render(
			<>
				<button type="button">Fora</button>
				<FullScreenDialog title="Caderno" onEscape={onEscape}>
					<button type="button">Seguinte</button>
				</FullScreenDialog>
			</>,
		);

		await userEvent.tab();
		await userEvent.tab();
		expect(screen.getByRole("button", { name: "Fora", hidden: true })).not.toHaveFocus();
		// The page behind is hidden from screen readers while the dialog is open.
		expect(screen.queryByRole("button", { name: "Fora" })).toBeNull();

		await userEvent.keyboard("{Escape}");
		expect(onEscape).toHaveBeenCalledOnce();
		expect(screen.getByRole("dialog")).toBeInTheDocument();
	});
});
