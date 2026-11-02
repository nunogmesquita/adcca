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
		onGateTest: vi.fn().mockResolvedValue(undefined),
		onClearance: vi.fn().mockResolvedValue(undefined),
	};
	render(<ReturnToPlayPanel injury={injury(over)} canEdit={canEdit} {...props} />);
	return props;
}

describe("ReturnToPlayPanel", () => {
	it("shows the stage, what it allows and that the player is out of call-ups", () => {
		show();
		expect(screen.getByText("Etapa atual: Controlo moderado")).toBeInTheDocument();
		expect(screen.getByText("Fora das convocatórias até à etapa 7.")).toBeInTheDocument();
		expect(screen.getByText(/Trabalho com bola/)).toBeInTheDocument();
	});

	it("moves a stage on or back", async () => {
		const { onMove } = show();
		fireEvent.click(screen.getByRole("button", { name: "Passar à etapa 4" }));
		await waitFor(() => expect(onMove).toHaveBeenCalledWith(4));
		fireEvent.click(screen.getByRole("button", { name: "Recuar à etapa 2" }));
		await waitFor(() => expect(onMove).toHaveBeenCalledWith(2));
	});

	it("says the player can be called up at stage 7", () => {
		show({ stage: 7, minuteCap: 20 });
		expect(screen.getByText("Já pode ser convocado.")).toBeInTheDocument();
		expect(screen.getByText(/Limite de 20 minutos/)).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: /Passar à etapa/ })).not.toBeInTheDocument();
	});

	it("shuts the gate on an uncleared concussion, with a way to clear it", () => {
		show({ kind: "CONCUSSAO", needsClearance: true });
		expect(screen.getByText("Concussão: falta a alta médica")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Passar à etapa 4" })).toBeDisabled();
		expect(screen.getByRole("button", { name: "Guardar alta" })).toBeInTheDocument();
		expect(screen.getAllByText("lock")).toHaveLength(4);
	});

	it("shows why a move was refused", async () => {
		const props = {
			onMove: vi.fn().mockRejectedValue(new Error("Falta a alta médica")),
			onGateTest: vi.fn(),
			onClearance: vi.fn(),
		};
		render(<ReturnToPlayPanel injury={injury()} canEdit {...props} />);
		fireEvent.click(screen.getByRole("button", { name: "Passar à etapa 4" }));
		expect(await screen.findByText("Falta a alta médica")).toBeInTheDocument();
	});

	it("records a gate test with both sides", async () => {
		const { onGateTest } = show();
		fireEvent.change(screen.getByLabelText("Lado lesionado"), { target: { value: "118" } });
		fireEvent.change(screen.getByLabelText("Lado saudável"), { target: { value: "142,5" } });
		fireEvent.click(screen.getByRole("button", { name: "Registar teste" }));
		await waitFor(() =>
			expect(onGateTest).toHaveBeenCalledWith({
				test: "SINGLE_HOP",
				injuredSide: 118,
				healthySide: 142.5,
			}),
		);
	});

	it("refuses a gate test with a side missing", async () => {
		const { onGateTest } = show();
		fireEvent.change(screen.getByLabelText("Lado lesionado"), { target: { value: "118" } });
		fireEvent.click(screen.getByRole("button", { name: "Registar teste" }));
		expect(await screen.findByText("Indique os dois lados.")).toBeInTheDocument();
		expect(onGateTest).not.toHaveBeenCalled();
	});

	it("shows the symmetry against the goal", () => {
		show({
			gateTests: [
				{
					test: "SINGLE_HOP",
					testedOn: "2026-10-30",
					injuredSide: 118,
					healthySide: 142,
					symmetryPercent: 83,
				},
			],
		});
		expect(screen.getByText("Salto a um pé: 83%, meta 90%")).toBeInTheDocument();
	});

	it("reads the record and the history", () => {
		show();
		expect(screen.getByText("Entorse, Tornozelo")).toBeInTheDocument();
		expect(screen.getByText("Jogo, minuto 31")).toBeInTheDocument();
		expect(screen.getByText("Sem contacto, Receção de salto")).toBeInTheDocument();
		expect(screen.getByText("Sem contacto, Sem saltos")).toBeInTheDocument();
		expect(screen.getByText("7 (ligeira)")).toBeInTheDocument();
		expect(screen.getByText(/Etapa 3, por Rui S\./)).toBeInTheDocument();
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
