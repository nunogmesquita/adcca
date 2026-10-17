import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Injury } from "@/api/coachPhysical";
import { InjuryLog } from "./InjuryLog";

afterEach(cleanup);

const open: Injury = {
	id: "i1",
	startedOn: "2026-10-10",
	endedOn: null,
	description: "Entorse",
	expectedReturn: "2026-11-01",
	notes: "Fisioterapia",
	open: true,
};
const closed: Injury = {
	...open,
	id: "i0",
	startedOn: "2026-02-01",
	endedOn: "2026-03-01",
	description: "Contratura",
	open: false,
	notes: null,
	expectedReturn: null,
};

function show(injuries: Injury[], canEdit = true) {
	const h = {
		onStart: vi.fn().mockResolvedValue(undefined),
		onUpdate: vi.fn().mockResolvedValue(undefined),
		onDelete: vi.fn().mockResolvedValue(undefined),
	};
	render(<InjuryLog injuries={injuries} canEdit={canEdit} {...h} />);
	return h;
}

describe("InjuryLog", () => {
	it("lists injuries with their dates, marking the open one with when they should be back", () => {
		show([open, closed]);
		expect(screen.getByText("Em aberto")).toBeInTheDocument();
		expect(
			screen.getByText(/Desde 10\/10\/2026 · Regresso previsto: 01\/11\/2026/),
		).toBeInTheDocument();
		expect(screen.getByText("01/02/2026 a 01/03/2026")).toBeInTheDocument();
		expect(screen.getByText("Fisioterapia")).toBeInTheDocument();
	});

	it("says there are none", () => {
		show([]);
		expect(screen.getByText("Sem lesões registadas.")).toBeInTheDocument();
	});

	it("registers an injury, but only when none is open", async () => {
		const { onStart } = show([closed]);
		await userEvent.click(screen.getByRole("button", { name: "Registar lesão" }));
		const dialog = await screen.findByRole("dialog");
		await userEvent.type(within(dialog).getByLabelText("O que aconteceu"), "Joelho");
		await userEvent.click(within(dialog).getByRole("button", { name: "Guardar lesão" }));
		await waitFor(() =>
			expect(onStart).toHaveBeenCalledWith(expect.objectContaining({ description: "Joelho" })),
		);
		cleanup();
		show([open]);
		expect(screen.queryByRole("button", { name: "Registar lesão" })).not.toBeInTheDocument();
	});

	it("ends an open injury today, keeping what was written", async () => {
		const { onUpdate } = show([open]);
		await userEvent.click(screen.getByRole("button", { name: "Terminar lesão" }));
		await waitFor(() => expect(onUpdate).toHaveBeenCalled());
		const [id, input] = onUpdate.mock.calls[0] as [
			string,
			{ endedOn: string; description: string },
		];
		expect(id).toBe("i1");
		expect(input.description).toBe("Entorse");
		expect(input.endedOn >= "2026-10-10").toBe(true);
	});

	it("deletes after confirming", async () => {
		const { onDelete } = show([closed]);
		await userEvent.click(screen.getByRole("button", { name: "Apagar" }));
		expect(onDelete).not.toHaveBeenCalled();
		const confirm = screen.getAllByRole("button", { name: "Apagar" }).at(-1) as HTMLElement;
		await userEvent.click(confirm);
		await waitFor(() => expect(onDelete).toHaveBeenCalledWith("i0"));
	});

	it("only reads when the coach cannot edit", () => {
		show([open, closed], false);
		expect(screen.queryByRole("button", { name: "Terminar lesão" })).not.toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Registar lesão" })).not.toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Editar" })).not.toBeInTheDocument();
	});

	it("shows why a change failed", async () => {
		const { onUpdate } = show([open]);
		onUpdate.mockRejectedValue(new Error("Sem ligação"));
		await userEvent.click(screen.getByRole("button", { name: "Terminar lesão" }));
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
	});
});
