import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AttendanceRow, AttendanceSheet } from "@/api/coachAttendance";
import { AttendancePage } from "./AttendancePage";
import { TeamProvider } from "./TeamContext";

const api = vi.hoisted(() => ({
	fetchAttendance: vi.fn(),
	saveAttendance: vi.fn(),
	setAttendanceWellness: vi.fn(),
	fetchGuestCandidates: vi.fn(),
	ATTENDANCE_STATUSES: ["PRESENT", "ABSENT", "EXCUSED", "LATE", "INJURED"],
	trained: (s: string) => s === "PRESENT" || s === "LATE",
}));
vi.mock("@/api/coachAttendance", () => api);
const extras = vi.hoisted(() => ({ fetchMedia: vi.fn(), addMedia: vi.fn(), removeMedia: vi.fn() }));
vi.mock("@/api/coachGameExtras", () => extras);

const row = (name: string, overrides: Partial<AttendanceRow> = {}): AttendanceRow => ({
	athleteId: name,
	name,
	jerseyNumber: 1,
	birthYear: 2013,
	guest: false,
	trial: false,
	status: "PRESENT",
	saved: false,
	injured: false,
	note: null,
	rpe: null,
	loadAu: null,
	wellness: null,
	...overrides,
});

const sheet = (overrides: Partial<AttendanceSheet> = {}): AttendanceSheet => ({
	eventId: "e1",
	startsAt: "2026-10-13T17:00:00Z",
	endsAt: "2026-10-13T18:30:00Z",
	utNumber: 3,
	durationMinutes: 90,
	wellnessEnabled: false,
	recorded: false,
	rows: [row("Ana"), row("Rui", { jerseyNumber: 2 })],
	...overrides,
});

function show(sport = "Futsal") {
	render(
		<MemoryRouter initialEntries={["/treinador/equipas/t1/presencas/e1"]}>
			<TeamProvider value={{ teamId: "t1", teamName: "Iniciados A", sport, level: "Iniciados" }}>
				<Routes>
					<Route
						path="/treinador/equipas/:teamId/presencas/:eventId"
						element={<AttendancePage />}
					/>
				</Routes>
			</TeamProvider>
		</MemoryRouter>,
	);
}

beforeEach(() => {
	for (const fn of [
		api.fetchAttendance,
		api.saveAttendance,
		api.setAttendanceWellness,
		api.fetchGuestCandidates,
	])
		fn.mockReset();
	api.fetchAttendance.mockImplementation(() => Promise.resolve(sheet()));
	api.fetchGuestCandidates.mockResolvedValue([]);
	extras.fetchMedia.mockReset();
	extras.fetchMedia.mockResolvedValue([]);
	sessionStorage.clear();
});
afterEach(cleanup);

describe("AttendancePage", () => {
	it("heads the sheet with the UT, the day in Lisbon time and the count of those present", async () => {
		show();
		expect(await screen.findByRole("heading", { name: "Presenças · UT 3" })).toBeInTheDocument();
		expect(
			screen.getByText(/terça-feira, 13 de outubro · 18:00–19:30 · 90 min/),
		).toBeInTheDocument();
		expect(screen.getByText("2 de 2 presentes")).toBeInTheDocument();
		expect(screen.getByText("Ainda não guardou as presenças desta UT.")).toBeInTheDocument();
	});

	it("saves an unrecorded sheet as suggested, without changing anything", async () => {
		api.saveAttendance.mockImplementation(() =>
			Promise.resolve(
				sheet({ recorded: true, rows: [row("Ana", { saved: true }), row("Rui", { saved: true })] }),
			),
		);
		show();
		const save = await screen.findByRole("button", { name: "Guardar presenças" });
		expect(save).toBeEnabled();
		await userEvent.click(save);

		await waitFor(() => expect(api.saveAttendance).toHaveBeenCalled());
		const inputs = api.saveAttendance.mock.calls[0]?.[2];
		expect(inputs.map((i: { status: string }) => i.status)).toEqual(["PRESENT", "PRESENT"]);
		expect(await screen.findByText("Presenças guardadas")).toBeInTheDocument();
		expect(save).toBeDisabled();
	});

	it("once recorded, only offers to save after something changed", async () => {
		api.fetchAttendance.mockImplementation(() =>
			Promise.resolve(
				sheet({ recorded: true, rows: [row("Ana", { saved: true }), row("Rui", { saved: true })] }),
			),
		);
		api.saveAttendance.mockImplementation(() =>
			Promise.resolve(
				sheet({
					recorded: true,
					rows: [row("Ana", { status: "ABSENT", saved: true }), row("Rui", { saved: true })],
				}),
			),
		);
		show();
		const save = await screen.findByRole("button", { name: "Guardar presenças" });
		expect(save).toBeDisabled();

		await userEvent.click(screen.getAllByText("Falta")[0] as HTMLElement);
		expect(screen.getByText("1 de 2 presentes")).toBeInTheDocument();
		expect(screen.getByText("Alterações por guardar")).toBeInTheDocument();
		await userEvent.click(save);

		await waitFor(() => expect(api.saveAttendance).toHaveBeenCalled());
		const inputs = api.saveAttendance.mock.calls[0]?.[2];
		expect(inputs.map((i: { status: string }) => i.status)).toEqual(["ABSENT", "PRESENT"]);
		expect(await screen.findByText("Presenças guardadas")).toBeInTheDocument();
	});

	it("asks no effort until the coach turns it on for the training", async () => {
		show();
		await screen.findByRole("heading", { name: /Presenças/ });
		expect(screen.queryByText(/Esforço percebido \(0 a 10\)/)).not.toBeInTheDocument();
		expect(screen.getByRole("switch", { name: "Esforço percebido" })).not.toBeChecked();
	});

	it("adds the effort and shows the total load", async () => {
		api.fetchAttendance.mockImplementation(() => Promise.resolve(sheet({ wellnessEnabled: true })));
		show();
		await screen.findByRole("heading", { name: /Presenças/ });
		await userEvent.click(screen.getAllByText("6")[0] as HTMLElement);
		expect(screen.getByText(/Carga total: 540 UA/)).toBeInTheDocument();
	});

	it("counts each status and marks everyone present at once", async () => {
		show();
		await userEvent.click((await screen.findAllByText("Falta"))[0] as HTMLElement);
		expect(screen.getByText("1 presente · 1 falta")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Marcar todos presentes" }));
		expect(screen.getByText("2 presentes")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Marcar todos presentes" })).toBeDisabled();
	});

	it("remembers an unsaved sheet for the session", async () => {
		show();
		await userEvent.click((await screen.findAllByText("Falta"))[0] as HTMLElement);
		cleanup();
		show();
		await screen.findByRole("heading", { name: /Presenças/ });
		expect(screen.getByText("1 de 2 presentes")).toBeInTheDocument();
	});

	it("adds a trial child and lets the coach take them off again", async () => {
		show();
		await userEvent.click(await screen.findByRole("button", { name: "Adicionar convidado" }));
		await userEvent.click(screen.getByRole("radio", { name: "Em experiência" }));
		await userEvent.type(screen.getByLabelText(/Nome de quem experimenta/), "Miguel");
		await userEvent.click(screen.getByRole("button", { name: "Adicionar" }));
		expect(screen.getByText("Miguel")).toBeInTheDocument();
		expect(screen.getByText("3 de 3 presentes")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Remover Miguel" }));
		expect(screen.queryByText("Miguel")).not.toBeInTheDocument();
	});

	it("asks this training's wellness questions when the coach turns them on", async () => {
		api.setAttendanceWellness.mockResolvedValue(sheet({ wellnessEnabled: true }));
		show("Voleibol");
		const toggle = await screen.findByRole("switch", { name: "Esforço e bem-estar" });
		expect(toggle).not.toBeChecked();
		await userEvent.click(toggle);
		await waitFor(() => expect(toggle).toBeChecked());
		expect(api.setAttendanceWellness).toHaveBeenCalledWith("t1", "e1", true);
	});

	it("shows why saving failed and keeps the marks", async () => {
		api.saveAttendance.mockRejectedValue(new Error("Sem permissão"));
		show();
		await userEvent.click((await screen.findAllByText("Falta"))[0] as HTMLElement);
		await userEvent.click(screen.getByRole("button", { name: "Guardar presenças" }));
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
		expect(screen.getByText("1 de 2 presentes")).toBeInTheDocument();
	});

	it("shows an error when the sheet can't be loaded", async () => {
		api.fetchAttendance.mockImplementation(() =>
			Promise.reject(new Error("A presença só se regista em treinos.")),
		);
		show();
		expect(await screen.findByText("A presença só se regista em treinos.")).toBeInTheDocument();
	});

	it("keeps links to the training's video on the sheet", async () => {
		extras.fetchMedia.mockResolvedValue([
			{
				id: "m1",
				url: "https://drive.google.com/x",
				label: "Treino em vídeo",
				kickoffOffsetSeconds: null,
			},
		]);
		show();
		expect(await screen.findByRole("link", { name: "Treino em vídeo" })).toBeInTheDocument();
		expect(screen.queryByLabelText(/Início do jogo no vídeo/)).not.toBeInTheDocument();
	});

	describe("for a sport without effort or video", () => {
		it("shows no UT, training plan tab or video links, and marks everyone present in one tap", async () => {
			api.fetchAttendance.mockImplementation(() =>
				Promise.resolve(sheet({ rows: [row("Ana", { status: "ABSENT" }), row("Rui")] })),
			);
			show("Xadrez");

			expect(await screen.findByRole("heading", { name: "Presenças" })).toBeInTheDocument();
			expect(screen.queryByRole("link", { name: "Plano" })).toBeNull();
			expect(screen.queryByText(/Vídeo/i)).toBeNull();
			expect(screen.getByText("Ainda não guardou as presenças desta sessão.")).toBeInTheDocument();
			expect(extras.fetchMedia).not.toHaveBeenCalled();
			expect(screen.queryByRole("switch", { name: "Perguntas de bem-estar" })).toBeNull();
			expect(screen.getByText("1 de 2 presentes")).toBeInTheDocument();

			await userEvent.click(screen.getByRole("button", { name: "Marcar todos presentes" }));
			expect(screen.getByText("2 de 2 presentes")).toBeInTheDocument();
		});

		it("says the sheet stays on the device when there is no signal to save", async () => {
			api.fetchAttendance.mockImplementation(() =>
				Promise.resolve(sheet({ rows: [row("Ana", { status: "ABSENT" })] })),
			);
			api.saveAttendance.mockRejectedValue(new TypeError("Failed to fetch"));
			show("Xadrez");
			await screen.findByText("0 de 1 presentes");

			await userEvent.click(screen.getByRole("radio", { name: "Presente" }));
			await userEvent.click(screen.getByRole("button", { name: "Guardar presenças" }));

			expect(
				await screen.findByText(/Sem ligação: as presenças não foram guardadas/),
			).toBeInTheDocument();
			expect(sessionStorage.getItem("adcca-attendance-draft-e1")).not.toBeNull();
		});
	});
});
