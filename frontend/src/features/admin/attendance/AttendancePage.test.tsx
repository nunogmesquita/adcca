import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AdminTraining } from "@/api/adminAttendance";
import { AttendancePage } from "./AttendancePage";
import { TrainingAttendancePage } from "./TrainingAttendancePage";

const api = vi.hoisted(() => ({
	fetchTrainingsBetween: vi.fn(),
	fetchUnmarkedTrainings: vi.fn(),
	fetchTraining: vi.fn(),
	fetchAdminAttendance: vi.fn(),
	saveAdminAttendance: vi.fn(),
	fetchAdminGuestCandidates: vi.fn(),
}));
vi.mock("@/api/adminAttendance", () => api);
vi.mock("@/api/activities", () => ({
	fetchSports: vi.fn().mockResolvedValue(["Futsal", "Karaté", "Xadrez"]),
}));
vi.mock("@/utils/dateUtils", async (original) => ({
	...(await original<typeof import("@/utils/dateUtils")>()),
	todayIso: () => "2026-12-24",
}));

const training = (id: string, day: string, more: Partial<AdminTraining> = {}): AdminTraining => ({
	eventId: id,
	teamId: `team-${id}`,
	teamName: `Equipa ${id}`,
	sport: "Futsal",
	startsAt: `${day}T18:00:00Z`,
	endsAt: `${day}T19:00:00Z`,
	location: "Pavilhão",
	attendance: null,
	...more,
});
const marked = training("feita", "2026-12-21", { attendance: { present: 9, total: 11 } });
const open = training("aberta", "2026-12-24", { sport: "Karaté" });
const coming = training("futura", "2026-12-26");
const old = training("antiga", "2026-11-03");

const row = {
	athleteId: "a1",
	name: "Eva",
	jerseyNumber: null,
	birthYear: 2018,
	guest: false,
	trial: false,
	status: "LATE",
	saved: true,
	injured: false,
	note: null,
	rpe: 6,
	minutes: 30,
	loadAu: 180,
	wellness: null,
};
const second = { ...row, athleteId: "a2", name: "Rita", status: "PRESENT", rpe: 4, minutes: null };
const sheet = (rows: object[]) => ({
	eventId: "aberta",
	startsAt: open.startsAt,
	endsAt: open.endsAt,
	utNumber: null,
	durationMinutes: 60,
	wellnessEnabled: false,
	recorded: true,
	rows,
});

const show = (path = "/admin/presencas") =>
	render(
		<MemoryRouter initialEntries={[path]}>
			<Routes>
				<Route path="/admin/presencas" element={<AttendancePage />} />
				<Route path="/admin/presencas/:teamId/:eventId" element={<TrainingAttendancePage />} />
			</Routes>
		</MemoryRouter>,
	);

beforeEach(() => {
	for (const fn of Object.values(api)) fn.mockReset();
	api.fetchTrainingsBetween.mockResolvedValue([marked, open, coming]);
	api.fetchUnmarkedTrainings.mockResolvedValue([open, old]);
	api.fetchTraining.mockResolvedValue(open);
	api.fetchAdminAttendance.mockResolvedValue(sheet([row, second]));
	api.saveAdminAttendance.mockImplementation(async (_t, _e, rows: object[]) =>
		sheet([
			{ ...row, ...rows[0] },
			{ ...second, ...rows[1] },
		]),
	);
	sessionStorage.clear();
});
afterEach(cleanup);

describe("AttendancePage", () => {
	it("shows this week's trainings by day, each with what is marked", async () => {
		show();
		expect(await screen.findByRole("link", { name: /Equipa feita.*9 de 11/ })).toBeInTheDocument();
		expect(api.fetchTrainingsBetween).toHaveBeenCalledWith("2026-12-21", "2026-12-27");
		expect(screen.getByRole("heading", { name: "21 a 27 de dezembro" })).toBeInTheDocument();
		expect(screen.getByRole("region", { name: /^Hoje, quinta-feira/ })).toBeInTheDocument();
		expect(screen.getByRole("link", { name: /Equipa aberta.*Por marcar/ })).toBeInTheDocument();
		expect(screen.getByRole("link", { name: /Equipa futura.*Em breve/ })).toBeInTheDocument();
	});

	it("moves week by week and back to today", async () => {
		show();
		await userEvent.click(await screen.findByRole("button", { name: "Semana anterior" }));
		await waitFor(() =>
			expect(api.fetchTrainingsBetween).toHaveBeenLastCalledWith("2026-12-14", "2026-12-20"),
		);
		await userEvent.click(screen.getByRole("button", { name: "Hoje" }));
		expect(await screen.findByText("21 a 27 de dezembro")).toBeInTheDocument();
	});

	it("lists every training nobody marked, whatever its week", async () => {
		show();
		await userEvent.click(await screen.findByRole("radio", { name: "Por marcar (2)" }));
		expect(await screen.findByRole("link", { name: /Equipa antiga/ })).toBeInTheDocument();
		expect(screen.queryByRole("link", { name: /Equipa feita/ })).not.toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Semana anterior" })).not.toBeInTheDocument();
	});

	it("keeps one sport, in the list and in the count", async () => {
		show("/admin/presencas?vista=por-marcar");
		await screen.findByRole("option", { name: "Xadrez" });
		await userEvent.selectOptions(screen.getByRole("combobox"), "Karaté");
		expect(screen.getByRole("radio", { name: "Por marcar (1)" })).toBeChecked();
		expect(screen.queryByRole("link", { name: /Equipa antiga/ })).not.toBeInTheDocument();
		await userEvent.selectOptions(screen.getByRole("combobox"), "Xadrez");
		expect(screen.getByText("Nenhum treino por marcar nesta modalidade.")).toBeInTheDocument();
	});

	it("says why the list did not load", async () => {
		api.fetchTrainingsBetween.mockRejectedValue(new Error("Sem ligação"));
		show();
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
	});
});

describe("TrainingAttendancePage", () => {
	it("corrects a sheet without losing what the coach wrote, and goes back to the same list", async () => {
		show("/admin/presencas?modalidade=Karat%C3%A9");
		await userEvent.click(await screen.findByRole("link", { name: /Equipa aberta/ }));
		expect(await screen.findByRole("heading", { name: "Equipa aberta" })).toBeInTheDocument();
		await userEvent.click(await screen.findByRole("button", { name: "Rita: Faltou" }));
		await userEvent.click(screen.getByRole("radio", { name: "Doença" }));
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
		expect(await screen.findByText("Presenças guardadas")).toBeInTheDocument();
		expect(api.saveAdminAttendance).toHaveBeenCalledWith("team-aberta", "aberta", [
			expect.objectContaining({ athleteId: "a1", status: "LATE", rpe: 6, minutes: 30 }),
			expect.objectContaining({ athleteId: "a2", status: "EXCUSED", absenceReason: "ILLNESS" }),
		]);
		await userEvent.click(screen.getByRole("link", { name: "Presenças" }));
		expect(await screen.findByRole("combobox")).toHaveValue("Karaté");
	});

	it("keeps a training closed until its day", async () => {
		api.fetchTraining.mockResolvedValue(coming);
		show("/admin/presencas/team-futura/futura");
		expect(await screen.findByText("Este treino ainda não aconteceu.")).toBeInTheDocument();
		expect(api.fetchAdminAttendance).not.toHaveBeenCalled();
	});

	it("says when the training is gone", async () => {
		api.fetchTraining.mockRejectedValue(new Error("Evento não encontrado"));
		show("/admin/presencas/team-x/x");
		expect(await screen.findByText("Evento não encontrado")).toBeInTheDocument();
	});
});
