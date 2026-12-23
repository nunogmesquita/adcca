import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { ActivityDetailPage } from "./ActivityDetailPage";

const api = vi.hoisted(() => ({
	fetchAdminActivity: vi.fn(),
	fetchActivityAthletes: vi.fn(),
	updateActivity: vi.fn(),
	createActivity: vi.fn(),
	deleteActivity: vi.fn(),
	fetchCoaches: vi.fn(),
	fetchSports: vi.fn(),
	fetchLocations: vi.fn(),
	fetchPrograms: vi.fn(),
	fetchActivityDeletionImpact: vi.fn(),
}));

vi.mock("@/api/admin.ts", () => api);
vi.mock("@/api/activities", () => api);
vi.mock("@/api/admin", () => api);
vi.mock("@/api/equipment", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/api/equipment")>()),
	fetchKitGroups: vi.fn().mockResolvedValue([]),
}));

const noHistory = {
	confirmationName: "Futsal Petizes",
	enrollments: 0,
	teams: 0,
	events: 0,
	attendance: 0,
	invoiceLines: 0,
	hasHistory: false,
};

// An activity of a season that is not the active one.
const futureActivity = {
	id: "act-2027",
	sport: "Futsal",
	level: "Petizes",
	season: "2027/2028",
	schedule: [{ weekday: "MONDAY", startTime: "17:00", endTime: "18:00" }],
	coach: "Rui Costa",
	coachId: "coach-1",
	price: 27,
	location: "Pavilhão",
	program: "Regular",
	birthYears: [2017],
	schoolYears: [],
	startDate: null,
	note: null,
	insuranceFee: null,
	annualEnrollmentFee: null,
	whatsappGroupLink: null,
	googleCalendarLink: null,
	enrolledAthleteCount: 0,
	suspendedAthleteCount: 0,
	maxAthletes: null,
	waitlistEnabled: false,
	waitlistedAthleteCount: 0,
};

function renderPage() {
	return render(
		<MemoryRouter initialEntries={["/admin/atividades/act-2027"]}>
			<Routes>
				<Route path="/admin/atividades/:id" element={<ActivityDetailPage />} />
			</Routes>
		</MemoryRouter>,
	);
}

describe("ActivityDetailPage", () => {
	afterEach(cleanup);

	beforeEach(() => {
		vi.clearAllMocks();
		api.fetchAdminActivity.mockResolvedValue(futureActivity);
		api.fetchActivityAthletes.mockResolvedValue([]);
		api.fetchCoaches.mockResolvedValue([]);
		api.fetchSports.mockResolvedValue([]);
		api.fetchLocations.mockResolvedValue([]);
		api.fetchPrograms.mockResolvedValue([]);
	});

	it("opens an activity that belongs to a non-active season", async () => {
		renderPage();

		expect(await screen.findByText("Futsal — Petizes")).toBeInTheDocument();
		expect(api.fetchAdminActivity).toHaveBeenCalledWith("act-2027");
	});

	it("shows the error when deleting fails", async () => {
		const user = userEvent.setup();
		api.deleteActivity.mockRejectedValue(new Error("Falha ao eliminar"));
		api.fetchActivityDeletionImpact.mockResolvedValue(noHistory);
		renderPage();
		await screen.findByText("Futsal — Petizes");

		await user.click(screen.getByRole("button", { name: "Eliminar" }));
		const dialog = await screen.findByRole("dialog");
		await user.click(
			Array.from(dialog.querySelectorAll("button")).find(
				(b) => b.textContent === "Eliminar",
			) as HTMLElement,
		);

		await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Falha ao eliminar"));
	});

	it("asks for the activity's name when deleting it would remove history", async () => {
		const user = userEvent.setup();
		api.fetchActivityDeletionImpact.mockResolvedValue({
			...noHistory,
			confirmationName: "Futsal Petizes",
			enrollments: 12,
			teams: 2,
			hasHistory: true,
		});
		api.deleteActivity.mockResolvedValue({ deleted: true, enrollmentCount: 0, message: "" });
		renderPage();
		await screen.findByText("Futsal — Petizes");

		await user.click(screen.getByRole("button", { name: "Eliminar" }));
		const dialog = await screen.findByRole("dialog");
		expect(await within(dialog).findByText("12 inscrição(ões)")).toBeInTheDocument();
		const confirm = within(dialog).getByRole("button", { name: "Eliminar com o histórico" });
		expect(confirm).toBeDisabled();

		await user.type(within(dialog).getByRole("textbox"), "Futsal Petizes");
		await user.click(confirm);

		await waitFor(() =>
			expect(api.deleteActivity).toHaveBeenCalledWith(expect.any(String), true, "Futsal Petizes"),
		);
	});

	async function startEditing(user: ReturnType<typeof userEvent.setup>) {
		const view = renderPage();
		await screen.findByText("Futsal — Petizes");
		await user.click(screen.getByRole("button", { name: "Editar informações da atividade" }));
		return { ...view, dialog: await screen.findByRole("dialog") };
	}

	it("edits the activity in a dialog and confirms with the toast", async () => {
		// Given
		const user = userEvent.setup();
		api.updateActivity.mockResolvedValue({ ...futureActivity, level: "Infantis" });
		const { dialog } = await startEditing(user);

		// When
		const level = within(dialog).getByDisplayValue("Petizes");
		await user.clear(level);
		await user.type(level, "Infantis");
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

		// Then
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(api.updateActivity.mock.calls[0]?.[1].level).toBe("Infantis");
		expect(screen.getByText("Futsal — Infantis")).toBeInTheDocument();
	});

	it("asks before discarding changes", async () => {
		// Given
		const user = userEvent.setup();
		const { dialog } = await startEditing(user);
		await user.type(within(dialog).getByDisplayValue("Petizes"), "s");

		// When
		await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));

		// Then
		expect(await screen.findByText("Descartar alterações?")).toBeInTheDocument();
		expect(api.updateActivity).not.toHaveBeenCalled();
	});

	it("closes at once when nothing changed", async () => {
		const user = userEvent.setup();
		const { dialog } = await startEditing(user);

		await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(screen.queryByText("Descartar alterações?")).toBeNull();
	});

	it("asks before saving overlapping slots and saves on confirm", async () => {
		const user = userEvent.setup();
		api.updateActivity.mockResolvedValue(futureActivity);
		const { dialog } = await startEditing(user);
		await user.click(within(dialog).getByRole("button", { name: "Adicionar horário" }));

		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
		await user.click(await screen.findByRole("button", { name: "Guardar mesmo assim" }));

		await waitFor(() => expect(api.updateActivity).toHaveBeenCalledTimes(1));
		expect(api.updateActivity.mock.calls[0]?.[1].schedule).toHaveLength(2);
	});

	it("keeps the dialog open when the overlap question is declined", async () => {
		const user = userEvent.setup();
		const { dialog } = await startEditing(user);
		await user.click(within(dialog).getByRole("button", { name: "Adicionar horário" }));

		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
		const question = await screen.findByRole("button", { name: "Guardar mesmo assim" });
		await user.click(
			within(question.closest('[role="dialog"]') as HTMLElement).getByRole("button", {
				name: "Cancelar",
			}),
		);

		expect(api.updateActivity).not.toHaveBeenCalled();
		expect(within(dialog).getByRole("button", { name: "Guardar" })).toBeInTheDocument();
	});

	it("shows the save error inside the dialog", async () => {
		const user = userEvent.setup();
		api.updateActivity.mockRejectedValue(new Error("Falha ao guardar"));
		const { dialog } = await startEditing(user);

		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

		expect(await within(dialog).findByText("Falha ao guardar")).toBeInTheDocument();
	});

	it("hides the edit button in the read-only coach panel", async () => {
		render(
			<ReadOnlyProvider readOnly>
				<MemoryRouter initialEntries={["/admin/atividades/act-2027"]}>
					<Routes>
						<Route path="/admin/atividades/:id" element={<ActivityDetailPage />} />
					</Routes>
				</MemoryRouter>
			</ReadOnlyProvider>,
		);
		await screen.findByText("Futsal — Petizes");

		expect(screen.queryByRole("button", { name: /^Editar/ })).toBeNull();
	});

	it("opens the create form prefilled with everything but the schedule", async () => {
		const user = userEvent.setup();
		const { container } = renderPage();
		await screen.findByText("Futsal — Petizes");

		await user.click(screen.getByRole("button", { name: "Duplicar atividade" }));

		expect(await screen.findByDisplayValue("Petizes")).toBeInTheDocument();
		expect(screen.getByDisplayValue("27")).toBeInTheDocument();
		expect(container.querySelectorAll('input[type="time"]')).toHaveLength(0);
	});

	it("blocks a slot without times", async () => {
		const user = userEvent.setup();
		const { dialog } = await startEditing(user);
		const start = dialog.querySelectorAll<HTMLInputElement>(
			'input[type="time"]',
		)[0] as HTMLInputElement;
		await user.clear(start);

		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

		expect(await within(dialog).findByText(/Preencha as horas/)).toBeInTheDocument();
		expect(api.updateActivity).not.toHaveBeenCalled();
	});

	it("blocks creating a duplicate until it has at least one schedule slot", async () => {
		const user = userEvent.setup();
		renderPage();
		await screen.findByText("Futsal — Petizes");
		await user.click(screen.getByRole("button", { name: "Duplicar atividade" }));
		expect(await screen.findByDisplayValue("Petizes")).toBeInTheDocument();
		expect(screen.getByRole("alert")).toHaveTextContent("Adicione pelo menos um horário.");

		await user.click(screen.getByRole("button", { name: "Criar atividade" }));

		expect(await screen.findAllByText("Adicione pelo menos um horário.")).not.toHaveLength(0);
		expect(api.createActivity).not.toHaveBeenCalled();
	});
});
