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
		onMoveStage: vi.fn().mockResolvedValue(undefined),
		onGateTest: vi.fn().mockResolvedValue(undefined),
		onClearance: vi.fn().mockResolvedValue(undefined),
	};
	render(<InjuryLog injuries={injuries} canEdit={canEdit} detailed {...h} />);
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
		await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));
		expect(onDelete).not.toHaveBeenCalled();
		const confirm = screen.getAllByRole("button", { name: "Eliminar" }).at(-1) as HTMLElement;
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

	it("sends the whole record back when ending an injury, so nothing is lost", async () => {
		const structured = {
			...open,
			kind: "ENTORSE",
			bodyPart: "JOELHO",
			modifications: [],
		} as Injury;
		const h = show([structured]);
		await userEvent.click(screen.getByRole("button", { name: "Terminar lesão" }));
		await waitFor(() =>
			expect(h.onUpdate).toHaveBeenCalledWith(
				"i1",
				expect.objectContaining({ kind: "ENTORSE", bodyPart: "JOELHO" }),
			),
		);
	});

	it("won't end or delete an uncleared concussion", () => {
		const concussion = { ...open, kind: "CONCUSSAO", needsClearance: true } as Injury;
		show([concussion]);
		expect(screen.getByRole("button", { name: "Terminar lesão" })).toBeDisabled();
		expect(screen.queryByRole("button", { name: "Eliminar" })).not.toBeInTheDocument();
	});

	it("opens the way back for an open injury with a stage", () => {
		show([
			{ ...open, stage: 2, modifications: [], gateTests: [], history: [] } as unknown as Injury,
		]);
		expect(screen.getByText("Etapa atual: Muito controlado")).toBeInTheDocument();
	});

	it("still takes a clearance when consent is gone and a concussion is owed one", () => {
		show([{ ...open, stage: null, needsClearance: true } as Injury]);
		expect(screen.queryByText(/Etapa atual/)).not.toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Guardar alta" })).toBeInTheDocument();
	});
});
