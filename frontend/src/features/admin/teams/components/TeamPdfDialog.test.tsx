import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamAthlete } from "@/api/teams.ts";
import { ExameMedicoDialog } from "./ExameMedicoDialog";
import { Modelo2Dialog } from "./Modelo2Dialog";

const mocks = vi.hoisted(() => ({
	fetchAthleteById: vi.fn(),
	modelo2: { print: vi.fn(), download: vi.fn() },
	exameMedico: { print: vi.fn(), download: vi.fn() },
}));
vi.mock("@/api/athletes", () => ({ fetchAthleteById: mocks.fetchAthleteById }));
vi.mock("@/utils/fillModelo2", () => ({ modelo2Form: mocks.modelo2 }));
vi.mock("@/utils/fillExameMedico", () => ({
	exameMedicoForm: mocks.exameMedico,
	isEligibleForExameMedico: (birthDate: string) => birthDate < "2020",
}));

const RUI = { id: "1", name: "Rui", birthDate: "2015-01-01", jerseyNumber: 7 } as TeamAthlete;
const EVA = { id: "2", name: "Eva", birthDate: "2022-01-01", jerseyNumber: null } as TeamAthlete;

beforeEach(() => {
	mocks.fetchAthleteById.mockImplementation(async (id: string) => ({
		name: id === "1" ? "Rui Costa" : "Eva Reis",
		parent: { name: "Ana", cc: "12345678" },
	}));
	for (const form of [mocks.modelo2, mocks.exameMedico]) {
		form.print.mockResolvedValue(undefined);
		form.download.mockResolvedValue(undefined);
	}
});

afterEach(() => {
	cleanup();
	vi.resetAllMocks();
});

const openModelo2 = () => {
	const onClose = vi.fn();
	render(
		<Modelo2Dialog
			athletes={[RUI, EVA]}
			teamName="Infantis A"
			season="2026/2027"
			level="Infantis"
			onClose={onClose}
		/>,
	);
	return onClose;
};

describe("Modelo2Dialog", () => {
	it("downloads the team's forms with each athlete's shirt number", async () => {
		const onClose = openModelo2();
		expect(screen.getByText("#7")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Descarregar ZIP" }));
		await waitFor(() => expect(onClose).toHaveBeenCalled());
		const [data, zipName] = mocks.modelo2.download.mock.calls[0] as [object[], string];
		expect(data).toEqual([
			expect.objectContaining({ athleteName: "Rui Costa", jerseyNumber: 7, level: "Infantis" }),
			expect.objectContaining({ athleteName: "Eva Reis", parentCc: "12345678" }),
		]);
		expect(zipName).toBe("modelo2_Infantis_A.zip");
	});

	it("prints only who is ticked", async () => {
		openModelo2();
		await userEvent.click(screen.getByRole("checkbox", { name: "Eva" }));
		expect(screen.getByRole("button", { name: "Descarregar PDF" })).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Imprimir" }));
		await waitFor(() => expect(mocks.modelo2.print).toHaveBeenCalledTimes(1));
		expect(mocks.modelo2.print.mock.calls[0]?.[0]).toHaveLength(1);
	});
});

describe("ExameMedicoDialog", () => {
	const openExame = (athletes: TeamAthlete[]) =>
		render(
			<ExameMedicoDialog
				athletes={athletes}
				teamName="Infantis A"
				sport="Futsal"
				level="Infantis"
				onClose={vi.fn()}
			/>,
		);

	it("lists only who is old enough for the exam", async () => {
		openExame([RUI, EVA]);
		expect(screen.queryByText("Eva")).toBeNull();
		await userEvent.click(screen.getByRole("button", { name: "Descarregar PDF" }));
		await waitFor(() =>
			expect(mocks.exameMedico.download).toHaveBeenCalledWith(
				[expect.objectContaining({ athleteName: "Rui Costa", sport: "Futsal" })],
				"exame_medico_Infantis_A.zip",
			),
		);
	});

	it("says so when nobody is", () => {
		openExame([EVA]);
		expect(screen.getByRole("button", { name: "Imprimir" })).toBeDisabled();
		expect(screen.queryByRole("checkbox")).toBeNull();
	});
});
