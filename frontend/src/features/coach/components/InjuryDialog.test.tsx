import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Injury } from "@/api/coachPhysical";
import { InjuryDialog } from "./InjuryDialog";

afterEach(cleanup);

const injury = {
	id: "i1",
	startedOn: "2026-10-10",
	endedOn: null,
	description: "Entorse",
	expectedReturn: null,
	notes: null,
	open: true,
	modifications: [],
	needsClearance: false,
} as unknown as Injury;

describe("InjuryDialog", () => {
	it("registers a new injury without asking for an end date", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(<InjuryDialog injury={null} onSave={onSave} onClose={vi.fn()} />);
		expect(screen.queryByLabelText("Fim")).not.toBeInTheDocument();
		await userEvent.type(screen.getByLabelText("O que aconteceu"), "Joelho");
		await userEvent.click(screen.getByRole("button", { name: "Guardar lesão" }));
		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith(
				expect.objectContaining({
					startedOn: null,
					endedOn: null,
					description: "Joelho",
					kind: null,
					modifications: [],
				}),
			),
		);
	});

	it("edits an existing injury, keeping its dates", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(<InjuryDialog injury={injury} onSave={onSave} onClose={vi.fn()} />);
		expect(screen.getByLabelText("O que aconteceu")).toHaveValue("Entorse");
		expect(screen.getByLabelText("Início")).toHaveValue("2026-10-10");
		await userEvent.click(screen.getByRole("button", { name: "Guardar lesão" }));
		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith(
				expect.objectContaining({ startedOn: "2026-10-10", description: "Entorse" }),
			),
		);
	});

	it("will not save an injury that ends before it started", async () => {
		render(<InjuryDialog injury={injury} onSave={vi.fn()} onClose={vi.fn()} />);
		const ended = screen.getByLabelText("Fim");
		await userEvent.type(ended, "2026-10-01");
		expect(screen.getByRole("button", { name: "Guardar lesão" })).toBeDisabled();
	});

	it("shows why it could not be saved", async () => {
		const onSave = vi.fn().mockRejectedValue(new Error("O atleta já tem uma lesão em aberto."));
		render(<InjuryDialog injury={null} onSave={onSave} onClose={vi.fn()} />);
		await userEvent.click(screen.getByRole("button", { name: "Guardar lesão" }));
		expect(await screen.findByText("O atleta já tem uma lesão em aberto.")).toBeInTheDocument();
	});

	it("records the structured detail, with the minute only for a game", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(<InjuryDialog injury={null} onSave={onSave} onClose={vi.fn()} />);
		const [part, kind] = screen.getAllByRole("combobox");
		await userEvent.selectOptions(kind as HTMLElement, "CONCUSSAO");
		await userEvent.selectOptions(part as HTMLElement, "CABECA");
		expect(screen.queryByLabelText("Minuto do jogo")).not.toBeInTheDocument();
		await userEvent.selectOptions(screen.getAllByRole("combobox")[4] as HTMLElement, "GAME");
		await userEvent.type(screen.getByLabelText("Minuto do jogo"), "31");
		await userEvent.click(
			screen.getByRole("checkbox", { name: "Encarregado de educação informado" }),
		);
		await userEvent.click(screen.getByRole("checkbox", { name: "Limite de minutos" }));
		await userEvent.type(
			screen.getByLabelText("Limite de minutos", { selector: "input[type=number]" }),
			"20",
		);
		await userEvent.click(screen.getByRole("button", { name: "Guardar lesão" }));
		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith(
				expect.objectContaining({
					kind: "CONCUSSAO",
					bodyPart: "CABECA",
					occurredIn: "GAME",
					matchMinute: 31,
					parentNotified: true,
					modifications: ["MINUTE_CAP"],
					minuteCap: 20,
				}),
			),
		);
	});

	it("won't let an uncleared concussion change type", () => {
		render(
			<InjuryDialog
				injury={{ ...injury, kind: "CONCUSSAO", needsClearance: true }}
				onSave={vi.fn()}
				onClose={vi.fn()}
			/>,
		);
		expect(screen.getAllByRole("combobox")[1]).toBeDisabled();
		expect(screen.getByText(/só muda de tipo depois da alta/)).toBeInTheDocument();
	});

	it("asks first for what, where and when, the rest folded under Mais detalhes", () => {
		const { container, unmount } = render(
			<InjuryDialog injury={null} onSave={vi.fn()} onClose={vi.fn()} />,
		);
		const details = container.ownerDocument.querySelector("details");
		expect(details?.open).toBe(false);
		expect(details?.textContent).toContain("Mecanismo");
		expect(details?.textContent).not.toContain("Zona do corpo");
		unmount();
		render(
			<InjuryDialog
				injury={{ ...injury, mechanism: "CONTACT" }}
				onSave={vi.fn()}
				onClose={vi.fn()}
			/>,
		);
		expect(document.querySelector("details")?.open).toBe(true);
	});

	it("offers a volleyball player volleyball's terms and no futsal ones", () => {
		render(<InjuryDialog injury={null} onSave={vi.fn()} onClose={vi.fn()} sports={["Voleibol"]} />);
		expect(screen.getAllByText("Receção de salto de ataque").length).toBeGreaterThan(0);
		expect(screen.queryByText("Mudança de direção")).toBeNull();
		expect(screen.getByLabelText("Sem mergulhos")).toBeInTheDocument();
		expect(screen.queryByLabelText("Só guarda-redes")).toBeNull();
	});
});
