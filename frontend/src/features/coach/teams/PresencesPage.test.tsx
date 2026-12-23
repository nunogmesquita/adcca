import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AttendanceRow } from "@/api/coachAttendance";
import type { TeamEvent } from "@/api/coachCalendar";
import { ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { PresencesPage } from "./PresencesPage";
import { TeamProvider } from "./TeamContext";

const attendance = vi.hoisted(() => ({
	fetchAttendance: vi.fn(),
	saveAttendance: vi.fn(),
	fetchGuestCandidates: vi.fn(),
}));
vi.mock("@/api/coachAttendance", async (original) => ({
	...(await original<typeof import("@/api/coachAttendance")>()),
	...attendance,
}));
const calendarApi = vi.hoisted(() => ({
	fetchSeasonSettings: vi.fn(),
	fetchCalendar: vi.fn(),
	createEvent: vi.fn(),
	updateEvent: vi.fn(),
	deleteEvent: vi.fn(),
}));
vi.mock("@/api/coachCalendar", async (original) => ({
	...(await original<typeof import("@/api/coachCalendar")>()),
	...calendarApi,
}));
vi.mock("@/utils/dateUtils", async (original) => ({
	...(await original<typeof import("@/utils/dateUtils")>()),
	todayIso: () => "2026-12-18",
}));

const training = (id: string, day: string, count?: TeamEvent["attendance"]): TeamEvent => ({
	id,
	type: "TRAINING",
	title: null,
	startsAt: `${day}T17:15:00Z`,
	endsAt: `${day}T18:15:00Z`,
	location: "Ginásio Pequeno",
	notes: null,
	version: 0,
	utNumber: null,
	attendance: count,
});
const settings = { trainingStart: "2026-09-01", trainingEnd: "2027-07-31", configured: true };
const trainings = [
	training("done", "2026-12-11", { present: 1, total: 2 }),
	training("today", "2026-12-18"),
	training("next", "2027-01-08"),
];

const row = (name: string, more: Partial<AttendanceRow> = {}): AttendanceRow => ({
	athleteId: name,
	name,
	jerseyNumber: null,
	birthYear: 2018,
	guest: false,
	trial: false,
	status: "PRESENT",
	saved: false,
	injured: false,
	note: null,
	rpe: null,
	minutes: null,
	loadAu: null,
	wellness: null,
	...more,
});
const sheet = (rows: AttendanceRow[], recorded = false) => ({
	eventId: "today",
	startsAt: "2026-12-18T17:15:00Z",
	endsAt: "2026-12-18T18:15:00Z",
	utNumber: null,
	durationMinutes: 60,
	wellnessEnabled: false,
	recorded,
	rows,
});

function show(path = "presencas", readOnly = false) {
	render(
		<MemoryRouter initialEntries={[`/treinador/equipas/t1/${path}`]}>
			<TeamProvider
				value={{ teamId: "t1", teamName: "Iniciação", sport: "Dança Criativa", level: "" }}
			>
				<ReadOnlyProvider readOnly={readOnly}>
					<Routes>
						<Route path="/:base/equipas/:teamId/presencas/:eventId?" element={<PresencesPage />} />
					</Routes>
				</ReadOnlyProvider>
			</TeamProvider>
		</MemoryRouter>,
	);
}

beforeEach(() => {
	for (const fn of [...Object.values(attendance), ...Object.values(calendarApi)]) fn.mockReset();
	calendarApi.fetchSeasonSettings.mockResolvedValue(settings);
	calendarApi.fetchCalendar.mockImplementation(async () => ({
		settings,
		events: trainings,
		blackouts: [],
		notes: [],
	}));
	attendance.fetchAttendance.mockImplementation(async () => sheet([row("Eva"), row("Rita")]));
	attendance.saveAttendance.mockImplementation(async (_t, _e, inputs: AttendanceRow[]) =>
		sheet(
			inputs.map((input, i) => ({ ...row(["Eva", "Rita"][i] ?? ""), ...input, saved: true })),
			true,
		),
	);
	sessionStorage.clear();
});
afterEach(cleanup);

describe("PresencesPage", () => {
	it("opens on today's training with everyone present", async () => {
		show();
		expect(await screen.findByRole("heading", { name: /18 de dezembro/ })).toBeInTheDocument();
		expect(screen.getByText("17:15 às 18:15, Ginásio Pequeno")).toBeInTheDocument();
		expect(await screen.findByText("2 presentes, 0 faltas")).toBeInTheDocument();
		expect(attendance.fetchAttendance).toHaveBeenCalledWith("t1", "today");
	});

	it("marks an absence and its reason, saves once, and counts the day again", async () => {
		show();
		await userEvent.click(await screen.findByRole("button", { name: "Rita: Faltou" }));
		await userEvent.click(screen.getByRole("radio", { name: "Doença" }));
		expect(screen.getByText("Faltou: doença")).toBeInTheDocument();
		expect(screen.getByText("1 presente, 1 falta")).toBeInTheDocument();
		expect(attendance.saveAttendance).not.toHaveBeenCalled();
		const loads = calendarApi.fetchCalendar.mock.calls.length;

		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
		expect(await screen.findByText("Presenças guardadas")).toBeInTheDocument();
		expect(attendance.saveAttendance.mock.calls[0]?.[2]).toMatchObject([
			{ status: "PRESENT", absenceReason: null },
			{ status: "EXCUSED", absenceReason: "ILLNESS" },
		]);
		expect(screen.queryByRole("radio")).toBeNull();
		expect(screen.getByRole("button", { name: "Guardado" })).toBeDisabled();
		await waitFor(() => expect(calendarApi.fetchCalendar.mock.calls.length).toBe(loads + 1));
	});

	it("keeps the marks on the device when there is no signal, also after changing day", async () => {
		attendance.saveAttendance.mockRejectedValue(new TypeError("Failed to fetch"));
		show();
		await userEvent.click(await screen.findByRole("button", { name: "Rita: Faltou" }));
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
		expect(await screen.findByText(/Sem ligação/)).toBeInTheDocument();
		await userEvent.click(screen.getByRole("link", { name: /11 de dezembro/ }));
		await waitFor(() => expect(attendance.fetchAttendance).toHaveBeenCalledWith("t1", "done"));
		await userEvent.click(screen.getByRole("link", { name: /18 de dezembro/ }));
		expect(await screen.findByText("1 presente, 1 falta")).toBeInTheDocument();
		expect(screen.getByRole("radio", { name: "Doença" })).toBeInTheDocument();
	});

	it("does not open the sheet before the day, but lets the training be changed", async () => {
		show("presencas/next");
		expect(await screen.findByText("Este treino ainda não aconteceu.")).toBeInTheDocument();
		expect(attendance.fetchAttendance).not.toHaveBeenCalled();
		await userEvent.click(screen.getByRole("button", { name: "Editar" }));
		expect(screen.getByRole("dialog", { name: "Editar treino" })).toBeInTheDocument();
	});

	it("deletes the open training and goes back to the one of today", async () => {
		calendarApi.deleteEvent.mockResolvedValue(undefined);
		show("presencas/done");
		await userEvent.click(await screen.findByRole("button", { name: "Editar" }));
		await userEvent.click(screen.getByRole("button", { name: "Apagar treino" }));
		const confirm = await screen.findByRole("dialog", { name: "Apagar treino?" });
		expect(confirm).toHaveTextContent("presenças de 2 atletas");
		await userEvent.click(within(confirm).getByRole("button", { name: "Apagar treino" }));
		await waitFor(() => expect(calendarApi.deleteEvent).toHaveBeenCalledWith("t1", "done"));
		expect(await screen.findByRole("heading", { name: /18 de dezembro/ })).toBeInTheDocument();
	});

	it("only reads on a team that is not the coach's", async () => {
		show("presencas", true);
		expect(await screen.findByText("Eva")).toBeInTheDocument();
		for (const name of ["Editar", "Novo treino", "Guardar", "Rita: Faltou"])
			expect(screen.queryByRole("button", { name })).toBeNull();
	});

	it("says a deleted training is gone, and offers a first one to a team with none", async () => {
		show("presencas/old");
		expect(await screen.findByText(/já não existe/)).toBeInTheDocument();
		cleanup();
		calendarApi.fetchCalendar.mockResolvedValue({ settings, events: [], blackouts: [], notes: [] });
		show();
		await userEvent.click(await screen.findByRole("button", { name: "Novo treino" }));
		expect(screen.getByRole("dialog", { name: "Novo treino" })).toBeInTheDocument();
	});
});
