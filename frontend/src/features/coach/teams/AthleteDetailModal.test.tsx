import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SquadAthlete } from "@/api/coachTeams";
import { AthleteDetailModal } from "./AthleteDetailModal";

const updateRosterEntry = vi.fn();
vi.mock("@/api/coachTeams", () => ({
	updateRosterEntry: (...args: unknown[]) => updateRosterEntry(...args),
}));
const saveBodyMeasures = vi.fn();
const saveInjured = vi.fn();
vi.mock("@/api/coachPhysical", () => ({
	saveBodyMeasures: (...args: unknown[]) => saveBodyMeasures(...args),
	saveInjured: (...args: unknown[]) => saveInjured(...args),
}));

const athlete: SquadAthlete = {
	athleteId: "a1",
	name: "Tomás Ferreira",
	birthDate: "2013-03-10",
	gender: "M",
	jerseyNumber: 7,
	position: null,
	photoUrl: null,
	height: 150,
	weight: 42,
	injury: null,
	emd: "DONE",
};

function show(
	overrides: Partial<SquadAthlete> = {},
	props: { sport?: string; teammates?: SquadAthlete[] } = {},
) {
	const onClose = vi.fn();
	const onSaved = vi.fn();
	render(
		<MemoryRouter>
			<AthleteDetailModal
				sport={props.sport ?? "Futsal"}
				athlete={{ ...athlete, ...overrides }}
				teammates={props.teammates}
				teamId="t1"
				attendance={{ sessions: 4, attended: 3, percent: 75 }}
				onClose={onClose}
				onRosterEntrySaved={onSaved}
			/>
		</MemoryRouter>,
	);
	return { onClose, onSaved };
}

const guardar = () => screen.getByRole("button", { name: "Guardar" });

async function typeNumber(value: string) {
	const number = screen.getByRole("spinbutton");
	await userEvent.clear(number);
	await userEvent.type(number, value);
}

afterEach(() => {
	cleanup();
	updateRosterEntry.mockReset();
	saveBodyMeasures.mockReset();
	saveInjured.mockReset();
});

describe("AthleteDetailModal", () => {
	it("shows the athlete's sporting profile and no government ids", () => {
		show();

		expect(screen.getByText(/#7 · Masculino/)).toBeInTheDocument();
		expect(screen.getByText("10/03/2013")).toBeInTheDocument();
		expect(screen.getByLabelText("Altura (cm)")).toHaveValue("150");
		expect(screen.getByLabelText("Peso (kg)")).toHaveValue("42");
		expect(screen.queryByText(/SNS/)).toBeNull();
	});

	it("labels a female athlete, and an unknown gender with a dash instead of a guess", () => {
		show({ gender: "F" });
		expect(screen.getByText(/Feminino/)).toBeInTheDocument();
		cleanup();

		show({ gender: "X" });
		expect(screen.queryByText(/Feminino/)).toBeNull();
		expect(screen.queryByText(/Masculino/)).toBeNull();
	});

	it("shows the injury, the trainings attended and the paperwork", () => {
		show({ injury: { startedOn: "2026-12-01", note: "Entorse" }, emd: "TODO" });
		expect(screen.getByRole("checkbox", { name: "Lesionado" })).toBeChecked();
		expect(screen.getByLabelText("Nota (opcional)")).toHaveValue("Entorse");
		expect(screen.getByText("Presente em 75% dos treinos (3 de 4)")).toBeInTheDocument();
		expect(screen.getByText("EMD em falta")).toBeInTheDocument();
	});

	it("marks the player injured, and available again, with the same Guardar", async () => {
		const injury = { startedOn: "2026-12-28", note: "Joelho" };
		saveInjured.mockResolvedValue({ injury });
		const { onSaved, onClose } = show();
		await userEvent.click(screen.getByRole("checkbox", { name: "Lesionado" }));
		await userEvent.type(screen.getByLabelText("Nota (opcional)"), "Joelho");
		await userEvent.click(guardar());
		await waitFor(() => expect(onClose).toHaveBeenCalled());
		expect(saveInjured).toHaveBeenCalledWith("a1", { injured: true, note: "Joelho" });
		expect(onSaved).toHaveBeenCalledWith({ ...athlete, injury });
		expect(saveBodyMeasures).not.toHaveBeenCalled();
		cleanup();

		saveInjured.mockResolvedValue({ injury: null });
		const again = show({ injury });
		await userEvent.click(screen.getByRole("checkbox", { name: "Lesionado" }));
		await userEvent.click(guardar());
		await waitFor(() => expect(again.onSaved).toHaveBeenCalledWith(athlete));
	});

	it("saves number and position with one Guardar in the footer, beside the full record", async () => {
		const updated = { ...athlete, jerseyNumber: 10, position: "PIVOT" as const };
		updateRosterEntry.mockResolvedValue(updated);
		const { onSaved, onClose } = show();
		expect(guardar()).toBeDisabled();
		expect(screen.getByRole("link", { name: "Ver ficha completa" })).toBeInTheDocument();

		await typeNumber("10");
		await userEvent.selectOptions(screen.getByRole("combobox"), "PIVOT");
		await userEvent.click(guardar());

		await waitFor(() => expect(onSaved).toHaveBeenCalledWith(updated));
		expect(updateRosterEntry).toHaveBeenCalledWith("t1", "a1", {
			jerseyNumber: 10,
			position: "PIVOT",
		});
		expect(onClose).toHaveBeenCalled();
	});

	it("overwrites height and weight, leaving the number alone, and keeps an emptied box", async () => {
		saveBodyMeasures.mockResolvedValue({ height: 152, weight: 42 });
		const { onSaved } = show();
		await userEvent.clear(screen.getByLabelText("Altura (cm)"));
		await userEvent.type(screen.getByLabelText("Altura (cm)"), "152");
		await userEvent.clear(screen.getByLabelText("Peso (kg)"));
		await userEvent.click(guardar());

		await waitFor(() =>
			expect(onSaved).toHaveBeenCalledWith({ ...athlete, height: 152, weight: 42 }),
		);
		expect(saveBodyMeasures).toHaveBeenCalledWith("a1", { height: 152, weight: undefined });
		expect(updateRosterEntry).not.toHaveBeenCalled();
	});

	it("passes on the saved number when the measures then fail, and stays open with the reason", async () => {
		const updated = { ...athlete, jerseyNumber: 10 };
		updateRosterEntry.mockResolvedValue(updated);
		saveBodyMeasures.mockRejectedValue(new Error("Altura deve ser no máximo 250 cm"));
		const { onSaved, onClose } = show();
		await typeNumber("10");
		await userEvent.clear(screen.getByLabelText("Altura (cm)"));
		await userEvent.type(screen.getByLabelText("Altura (cm)"), "300");
		await userEvent.click(guardar());

		expect(await screen.findByText("Altura deve ser no máximo 250 cm")).toBeInTheDocument();
		expect(onSaved).toHaveBeenCalledWith(updated);
		expect(onClose).not.toHaveBeenCalled();
	});

	it("asks before throwing away unsaved changes", async () => {
		const { onClose } = show();
		await typeNumber("11");
		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(await screen.findByText("Descartar alterações?")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Continuar a editar" }));
		expect(onClose).not.toHaveBeenCalled();
		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
		await userEvent.click(await screen.findByRole("button", { name: "Descartar" }));
		expect(onClose).toHaveBeenCalled();
	});

	it("shows the server's reason and stays open when the number is taken", async () => {
		updateRosterEntry.mockRejectedValue(
			new Error("O número 9 já está atribuído a outro atleta desta equipa"),
		);
		const { onClose } = show();
		await typeNumber("9");
		await userEvent.click(guardar());
		expect(await screen.findByText(/já está atribuído/)).toBeInTheDocument();
		expect(onClose).not.toHaveBeenCalled();
	});

	it("refuses a number above 99 or one a teammate wears, without calling the server", async () => {
		const rui = { ...athlete, athleteId: "a2", name: "Rui", jerseyNumber: 10 };
		show({}, { teammates: [athlete, rui] });
		await typeNumber("100");
		expect(screen.getByText("Indique um número entre 0 e 99.")).toBeInTheDocument();
		expect(guardar()).toBeDisabled();
		await typeNumber("10");
		expect(screen.getByText(/Rui/)).toBeInTheDocument();
		expect(guardar()).toBeDisabled();
	});

	it("has no number or position to edit for a sport without them", () => {
		show({}, { sport: "Xadrez" });
		expect(screen.queryByRole("spinbutton")).toBeNull();
		expect(screen.queryByText("Número e posição")).toBeNull();
	});
});
