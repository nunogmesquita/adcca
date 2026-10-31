import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SquadAthlete } from "@/api/coachTeams";
import { AthleteDetailModal } from "./AthleteDetailModal";

const api = vi.hoisted(() => ({ updateClinicalStatus: vi.fn() }));

vi.mock("@/api/coachTeams", () => api);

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
	clinicalStatus: null,
	physicalConsent: true,
};

/** The clinical status is the second select: the first is the player's position. */
function statusSelect() {
	return screen.getAllByRole("combobox")[1];
}

function show(overrides: Partial<SquadAthlete> = {}) {
	const onUpdated = vi.fn();
	const onClose = vi.fn();
	render(
		<AthleteDetailModal
			sport="Futsal"
			athlete={{ ...athlete, ...overrides }}
			teamId="t1"
			onClose={onClose}
			onUpdated={onUpdated}
			onRosterEntrySaved={vi.fn()}
		/>,
	);
	return { onUpdated, onClose };
}

beforeEach(() => {
	api.updateClinicalStatus.mockReset();
});

afterEach(() => {
	cleanup();
});

describe("AthleteDetailModal", () => {
	it("without consent records only that the athlete is unavailable", async () => {
		show({ physicalConsent: false });
		await userEvent.selectOptions(statusSelect(), "INJURED");
		expect(screen.getByRole("option", { name: "Indisponível" })).toBeInTheDocument();
		expect(screen.queryByLabelText("Descrição da lesão")).toBeNull();
		expect(screen.queryByText("Notas")).toBeNull();
		expect(screen.getByText(/Sem autorização do encarregado/)).toBeInTheDocument();
	});

	it("shows the athlete's sporting profile and no government ids", () => {
		show();

		expect(screen.getByText(/#7 · Masculino/)).toBeInTheDocument();
		expect(screen.getByText("10/03/2013")).toBeInTheDocument();
		expect(screen.getByText("150 cm")).toBeInTheDocument();
		expect(screen.getByText("42 kg")).toBeInTheDocument();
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

	it("offers only available or injured, since an injury is open until it ends", () => {
		show();
		const options = within(statusSelect()).getAllByRole("option");
		expect(options.map((o) => o.textContent)).toEqual(["Disponível", "Lesionado"]);
	});

	it("asks for injury details only when the athlete is injured", async () => {
		show();
		expect(screen.queryByLabelText("Descrição da lesão")).toBeNull();

		await userEvent.selectOptions(statusSelect(), "INJURED");

		expect(screen.getByLabelText("Descrição da lesão")).toBeInTheDocument();
		expect(screen.getByLabelText("Data prevista de retorno")).toBeInTheDocument();
	});

	it("saves the status and hands the updated athlete back", async () => {
		const updated = { ...athlete, clinicalStatus: { status: "INJURED" } };
		api.updateClinicalStatus.mockResolvedValue(updated);
		const { onUpdated } = show();

		await userEvent.selectOptions(statusSelect(), "INJURED");
		await userEvent.type(screen.getByLabelText("Descrição da lesão"), "Entorse");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(api.updateClinicalStatus).toHaveBeenCalledWith("t1", "a1", {
			status: "INJURED",
			injuryDescription: "Entorse",
			expectedReturn: null,
			notes: null,
		});
		expect(onUpdated).toHaveBeenCalledWith(updated);
	});

	it("shows why saving failed and stays open", async () => {
		api.updateClinicalStatus.mockRejectedValue(new Error("Não tem permissão"));
		const { onUpdated } = show();

		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(await screen.findByRole("alert")).toHaveTextContent("Não tem permissão");
		expect(onUpdated).not.toHaveBeenCalled();
	});
});
