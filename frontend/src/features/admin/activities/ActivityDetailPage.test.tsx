import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
}));

vi.mock("@/api/admin.ts", () => api);
vi.mock("@/api/admin", () => api);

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

	async function startEditing(user: ReturnType<typeof userEvent.setup>) {
		renderPage();
		await screen.findByText("Futsal — Petizes");
		await user.click(screen.getByRole("button", { name: "Editar" }));
	}

	it("asks before saving overlapping slots and saves on confirm", async () => {
		const user = userEvent.setup();
		api.updateActivity.mockResolvedValue(futureActivity);
		await startEditing(user);
		await user.click(await screen.findByRole("button", { name: "+ Adicionar" }));

		await user.click(screen.getByRole("button", { name: "Guardar" }));
		expect(api.updateActivity).not.toHaveBeenCalled();
		await user.click(await screen.findByRole("button", { name: "Guardar mesmo assim" }));

		await waitFor(() => expect(api.updateActivity).toHaveBeenCalledTimes(1));
		expect(api.updateActivity.mock.calls[0]?.[1].schedule).toHaveLength(2);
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
		const { container } = renderPage();
		await screen.findByText("Futsal — Petizes");
		await user.click(screen.getByRole("button", { name: "Editar" }));
		const start = container.querySelectorAll<HTMLInputElement>(
			'input[type="time"]',
		)[0] as HTMLInputElement;
		await user.clear(start);

		await user.click(screen.getByRole("button", { name: "Guardar" }));

		expect(await screen.findByText(/Preencha as horas/)).toBeInTheDocument();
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
