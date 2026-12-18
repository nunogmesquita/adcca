import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Injury } from "@/api/coachPhysical";
import { ReturnToPlayPanel } from "./ReturnToPlayPanel";

afterEach(cleanup);

const injury = (over: Partial<Injury> = {}): Injury => ({
	id: "i1",
	startedOn: "2026-10-24",
	endedOn: null,
	description: null,
	expectedReturn: null,
	notes: null,
	open: true,
	daysLost: 7,
	severity: "MILD",
	bodyPart: "TORNOZELO",
	kind: "ENTORSE",
	mechanism: "NON_CONTACT",
	action: "LANDING",
	occurredIn: "GAME",
	matchMinute: 31,
	diagnosedBy: "PHYSIO",
	parentNotified: true,
	stage: 3,
	modifications: ["NO_CONTACT", "NO_JUMPS"],
	minuteCap: null,
	gateTests: [],
	clearance: null,
	needsClearance: false,
	history: [
		{ stage: 0, changedOn: "2026-10-24", changedBy: null },
		{ stage: 3, changedOn: "2026-10-27", changedBy: "Rui S." },
	],
	...over,
});

function show(over: Partial<Injury> = {}, canEdit = true) {
	const props = {
		onMove: vi.fn().mockResolvedValue(undefined),
		onClearance: vi.fn().mockResolvedValue(undefined),
	};
	render(<ReturnToPlayPanel injury={injury(over)} canEdit={canEdit} {...props} />);
	return props;
}

describe("ReturnToPlayPanel", () => {
	it("shows the step, what it allows and that the player is out of call-ups", () => {
		show();
		expect(screen.getByText("Etapa atual: Em recuperação")).toBeInTheDocument();
		expect(
			screen.getByText("Fora das convocatórias até estar pronto para jogo."),
		).toBeInTheDocument();
		expect(screen.getByText(/Treina com limites/)).toBeInTheDocument();
		expect(screen.queryByText("Para passar de etapa")).not.toBeInTheDocument();
		expect(screen.queryByText("Testes de regresso")).not.toBeInTheDocument();
	});

	it("moves on to ready or back to stopped", async () => {
		const { onMove } = show();
		fireEvent.click(screen.getByRole("button", { name: "Passar a Pronto para jogo" }));
		await waitFor(() => expect(onMove).toHaveBeenCalledWith(7));
		fireEvent.click(screen.getByRole("button", { name: "Voltar a Parado" }));
		await waitFor(() => expect(onMove).toHaveBeenCalledWith(0));
	});

	it("starts recovery as training with limits", async () => {
		const { onMove } = show({ stage: 0 });
		fireEvent.click(screen.getByRole("button", { name: "Passar a Em recuperação" }));
		await waitFor(() => expect(onMove).toHaveBeenCalledWith(5));
	});

	it("says the player can be called up once ready", () => {
		show({ stage: 7, minuteCap: 20 });
		expect(screen.getByText("Já pode ser convocado.")).toBeInTheDocument();
		expect(screen.getByText(/Limite de 20 minutos/)).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: /Passar a/ })).not.toBeInTheDocument();
	});

	it("keeps an uncleared concussion short of contact and of games, with a way to clear it", async () => {
		const { onMove } = show({ kind: "CONCUSSAO", needsClearance: true, stage: 0 });
		expect(screen.getByText("Concussão: falta a alta médica")).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "Passar a Em recuperação" }));
		await waitFor(() => expect(onMove).toHaveBeenCalledWith(3));
		expect(screen.getByRole("button", { name: "Guardar alta" })).toBeInTheDocument();
		expect(screen.getAllByText("lock")).toHaveLength(1);
	});

	it("won't let an uncleared concussion be ready for games", () => {
		show({ kind: "CONCUSSAO", needsClearance: true, stage: 3 });
		expect(screen.getByRole("button", { name: "Passar a Pronto para jogo" })).toBeDisabled();
	});

	it("shows why a move was refused", async () => {
		const props = {
			onMove: vi.fn().mockRejectedValue(new Error("Falta a alta médica")),
			onClearance: vi.fn(),
		};
		render(<ReturnToPlayPanel injury={injury()} canEdit {...props} />);
		fireEvent.click(screen.getByRole("button", { name: "Passar a Pronto para jogo" }));
		expect(await screen.findByText("Falta a alta médica")).toBeInTheDocument();
	});

	it("reads the record and the history", () => {
		show();
		expect(screen.getByText("Entorse, Tornozelo")).toBeInTheDocument();
		expect(screen.getByText("Jogo, minuto 31")).toBeInTheDocument();
		expect(screen.getByText("Sem contacto, Receção de salto")).toBeInTheDocument();
		expect(screen.getByText("Sem contacto, Sem saltos")).toBeInTheDocument();
		expect(screen.getByText("7 (ligeira)")).toBeInTheDocument();
		expect(screen.getByText(/Em recuperação, por Rui S\./)).toBeInTheDocument();
	});

	it("shows a clearance with its file", () => {
		show({
			clearance: {
				name: "Dra. Reis",
				role: "DOCTOR",
				date: "2026-10-30",
				fileUrl: "https://files.test/alta.pdf",
			},
		});
		expect(screen.getByText(/Dra\. Reis, Médico, 30\/10\/2026/)).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Ver alta" })).toHaveAttribute(
			"href",
			"https://files.test/alta.pdf",
		);
	});

	it("offers nothing to change to whoever only reads", () => {
		show({}, false);
		expect(screen.queryAllByRole("button")).toHaveLength(0);
	});
});
