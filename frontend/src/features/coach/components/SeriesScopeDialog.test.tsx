import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SeriesScopeDialog } from "./SeriesScopeDialog";

afterEach(cleanup);

describe("SeriesScopeDialog", () => {
	it("picks only this event, this and the following, or neither", async () => {
		const onPick = vi.fn();
		const onCancel = vi.fn();
		render(<SeriesScopeDialog title="T" message="M" onPick={onPick} onCancel={onCancel} />);
		await userEvent.click(screen.getByRole("button", { name: "Só este" }));
		await userEvent.click(screen.getByRole("button", { name: "Este e os seguintes" }));
		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(onPick.mock.calls).toEqual([["ONE"], ["FOLLOWING"]]);
		expect(onCancel).toHaveBeenCalledOnce();
	});
});
