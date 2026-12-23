import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PHONE_QUERY, TOUCH_QUERY } from "@/hooks/useMediaQuery";
import { AdminSchedulesPage } from "./SchedulesPage";

const mockFetchSeasons = vi.fn();
const mockFetchAdminActivities = vi.fn();

vi.mock("@/api/seasons", () => ({
	fetchSeasons: (...args: unknown[]) => mockFetchSeasons(...args),
}));
// The page keeps its season in the address; these tests render it without a router.
vi.mock("react-router", () => ({ useSearchParams: () => [new URLSearchParams(), vi.fn()] }));
vi.mock("@/api/admin", () => ({
	fetchSeasons: (...args: unknown[]) => mockFetchSeasons(...args),
	fetchAdminActivities: (...args: unknown[]) => mockFetchAdminActivities(...args),
	fetchSports: vi.fn().mockResolvedValue(["Futsal", "Voleibol", "Xadrez"]),
	fetchLocations: vi.fn().mockResolvedValue(["Pavilhão", "Ginásio Pequeno"]),
	fetchPrograms: vi.fn().mockResolvedValue(["Regular", "Hoopi"]),
}));

const ACTIVE_SEASON = { id: "s1", name: "2026/2027", active: true };

function makeActivity(
	overrides: Partial<{
		id: string;
		sport: string;
		level: string;
		season: string;
		schedule: { weekday: string; startTime: string; endTime: string }[];
		coach: string | null;
		price: number;
		location: string;
		program: string;
		birthYears: number[];
		schoolYears: string[];
		startDate: string | null;
		note: string | null;
	}> = {},
) {
	return {
		id: "act-1",
		sport: "Futsal",
		level: "Petizes",
		season: "2026/2027",
		schedule: [{ weekday: "MONDAY", startTime: "17:00", endTime: "18:00" }],
		coach: "Prof. João",
		price: 27,
		location: "Pavilhão",
		program: "Regular",
		birthYears: [2018, 2019],
		schoolYears: ["ANO_3"],
		startDate: null,
		note: null,
		...overrides,
	};
}

describe("AdminSchedules", () => {
	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
	});

	it("should show loading state initially", () => {
		mockFetchSeasons.mockReturnValue(new Promise(() => {}));
		mockFetchAdminActivities.mockReturnValue(new Promise(() => {}));

		render(<AdminSchedulesPage />);

		expect(screen.getByText("A carregar...")).toBeInTheDocument();
	});

	it("should render page title and the active season in the selector", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([makeActivity()]);

		render(<AdminSchedulesPage />);

		await waitFor(() => {
			expect(screen.getByText("Horários")).toBeInTheDocument();
			expect(screen.getByLabelText("Selecionar época")).toHaveValue("2026/2027");
		});
	});

	it("starts on the pavilion for admins and on every place for coaches", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({ sport: "Dança Criativa", location: "Ginásio Pequeno" }),
		]);

		const { unmount } = render(<AdminSchedulesPage />);
		await screen.findByLabelText("Selecionar época");
		expect(screen.queryByText("Dança Criativa")).not.toBeInTheDocument();
		unmount();

		render(<AdminSchedulesPage initialLocations={[]} />);
		expect(await screen.findByText("Dança Criativa")).toBeInTheDocument();
	});

	it("should render weekday headers", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([makeActivity()]);

		render(<AdminSchedulesPage />);

		await waitFor(() => {
			expect(screen.getByText("Segunda")).toBeInTheDocument();
		});
		expect(screen.getByText("Terça")).toBeInTheDocument();
		expect(screen.getByText("Quarta")).toBeInTheDocument();
		expect(screen.getByText("Quinta")).toBeInTheDocument();
		expect(screen.getByText("Sexta")).toBeInTheDocument();
	});

	it("should display activity sport and level in calendar block", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([makeActivity()]);

		render(<AdminSchedulesPage />);

		await waitFor(() => {
			expect(screen.getByText("Petizes")).toBeInTheDocument();
		});
	});

	it("should show time range in the block", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([makeActivity()]);

		render(<AdminSchedulesPage />);

		await waitFor(() => {
			expect(screen.getAllByText(/17:00.*18:00/).length).toBeGreaterThanOrEqual(1);
		});
	});

	it("should default location filter to Pavilhão", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({ id: "act-1", location: "Pavilhão" }),
			makeActivity({
				id: "act-2",
				sport: "Xadrez",

				level: "Avançado",
				location: "Sala Xadrez",
				schedule: [{ weekday: "TUESDAY", startTime: "15:00", endTime: "16:00" }],
			}),
		]);

		render(<AdminSchedulesPage />);

		await waitFor(() => {
			expect(screen.getByText("Petizes")).toBeInTheDocument();
		});
		// Xadrez should NOT be visible in the calendar since default is PAVILHAO
		expect(screen.queryByText("Avançado")).not.toBeInTheDocument();
	});

	it("should filter by sport using multi-select", async () => {
		const user = userEvent.setup();
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({ id: "act-1", sport: "Futsal" }),
			makeActivity({
				id: "act-2",
				sport: "Voleibol",

				level: "Sub-14",
				schedule: [{ weekday: "TUESDAY", startTime: "18:00", endTime: "19:30" }],
			}),
		]);

		render(<AdminSchedulesPage />);

		// Both in PAVILHAO, so both visible initially
		await waitFor(() => {
			expect(screen.getByText("Petizes")).toBeInTheDocument();
		});
		expect(screen.getByText("Sub-14")).toBeInTheDocument();

		// Open sport filter dropdown and select only Futsal
		await user.click(screen.getByText(/Todos \(2\)/));
		await user.click(screen.getByRole("button", { name: "Futsal" }));

		await waitFor(() => {
			expect(screen.queryByText("Sub-14")).not.toBeInTheDocument();
		});
		expect(screen.getByText("Petizes")).toBeInTheDocument();
	});

	it("should filter by location using legend", async () => {
		const user = userEvent.setup();
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({ id: "act-1", location: "Pavilhão" }),
			makeActivity({
				id: "act-2",
				sport: "Xadrez",

				level: "Avançado",
				location: "Sala Xadrez",
				schedule: [
					{
						weekday: "WEDNESDAY",

						startTime: "14:00",
						endTime: "15:00",
					},
				],
			}),
		]);

		render(<AdminSchedulesPage />);

		// Default is PAVILHAO only
		await waitFor(() => {
			expect(screen.getByText("Petizes")).toBeInTheDocument();
		});
		expect(screen.queryByText("Avançado")).not.toBeInTheDocument();

		// Click "Sala Xadrez" legend to add it (cumulative)
		await user.click(screen.getByRole("button", { name: "Sala Xadrez" }));

		await waitFor(() => {
			expect(screen.getByText("Avançado")).toBeInTheDocument();
		});
		// Pavilhão activities still visible (cumulative)
		expect(screen.getByText("Petizes")).toBeInTheDocument();
	});

	it("should remove a location from filter when clicking active legend item", async () => {
		const user = userEvent.setup();
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({ id: "act-1", location: "Pavilhão" }),
		]);

		render(<AdminSchedulesPage />);

		await waitFor(() => {
			expect(screen.getByText("Petizes")).toBeInTheDocument();
		});

		// Click "Pavilhão" legend to remove it from filter
		// The legend chip, not the location filter that shows the same name.
		const legend = screen
			.getAllByRole("button", { name: "Pavilhão" })
			.find((b) => !b.hasAttribute("aria-expanded")) as HTMLElement;
		await user.click(legend);

		// No location filter means all show, but since we only have PAVILHAO activity
		// and empty set = show all, Petizes should still be visible
		await waitFor(() => {
			expect(screen.getByText("Petizes")).toBeInTheDocument();
		});
	});

	it("should show Limpar filtros button when a filter is active", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([makeActivity()]);

		render(<AdminSchedulesPage />);

		await waitFor(() => {
			// Default PAVILHAO filter is active, so button should show
			expect(screen.getByText("Limpar filtros")).toBeInTheDocument();
		});
	});

	it("should clear all filters when Limpar filtros is clicked", async () => {
		const user = userEvent.setup();
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({ id: "act-1", location: "Pavilhão" }),
			makeActivity({
				id: "act-2",
				sport: "Xadrez",

				level: "Avançado",
				location: "Sala Xadrez",
				schedule: [
					{
						weekday: "WEDNESDAY",

						startTime: "14:00",
						endTime: "15:00",
					},
				],
			}),
		]);

		render(<AdminSchedulesPage />);

		await waitFor(() => {
			expect(screen.getByText("Limpar filtros")).toBeInTheDocument();
		});

		await user.click(screen.getByText("Limpar filtros"));

		// Now both activities should be visible (no filter)
		await waitFor(() => {
			expect(screen.getByText("Avançado")).toBeInTheDocument();
		});
		expect(screen.getByText("Petizes")).toBeInTheDocument();
		// Button should disappear
		expect(screen.queryByText("Limpar filtros")).not.toBeInTheDocument();
	});

	it("should render legend with location colors", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({ id: "act-1", location: "Pavilhão" }),
			makeActivity({
				id: "act-2",
				location: "Sala Xadrez",
				schedule: [{ weekday: "TUESDAY", startTime: "10:00", endTime: "11:00" }],
			}),
		]);

		render(<AdminSchedulesPage />);

		await waitFor(() => {
			expect(screen.getAllByText("Pavilhão").length).toBeGreaterThan(0);
		});
		expect(screen.getAllByText("Sala Xadrez").length).toBeGreaterThan(0);
	});

	it("should show summary with activity and block counts", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({
				id: "act-1",
				schedule: [
					{ weekday: "MONDAY", startTime: "17:00", endTime: "18:00" },
					{
						weekday: "WEDNESDAY",

						startTime: "17:00",
						endTime: "18:00",
					},
				],
			}),
		]);

		render(<AdminSchedulesPage />);

		await waitFor(() => {
			expect(screen.getByText("1 atividade(s) · 2 bloco(s) no horário")).toBeInTheDocument();
		});
	});

	// --- Corner cases ---

	it("should handle empty activity list gracefully", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([]);

		render(<AdminSchedulesPage />);

		await waitFor(() => {
			expect(screen.getByText("0 atividade(s) · 0 bloco(s) no horário")).toBeInTheDocument();
		});
	});

	it("should handle no active season", async () => {
		mockFetchSeasons.mockResolvedValue([{ id: "s1", name: "2025/2026", active: false }]);

		render(<AdminSchedulesPage />);

		await waitFor(() => {
			expect(screen.getByText("Horários")).toBeInTheDocument();
			expect(screen.getByText("0 atividade(s) · 0 bloco(s) no horário")).toBeInTheDocument();
		});
	});

	it("should handle activities with multiple schedule slots on different days", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({
				id: "act-1",
				schedule: [
					{ weekday: "MONDAY", startTime: "17:00", endTime: "18:00" },
					{
						weekday: "WEDNESDAY",

						startTime: "17:00",
						endTime: "18:00",
					},
					{ weekday: "FRIDAY", startTime: "17:00", endTime: "18:00" },
				],
			}),
		]);

		render(<AdminSchedulesPage />);

		await waitFor(() => {
			// Level appears 3 times (once per block)
			expect(screen.getAllByText("Petizes")).toHaveLength(3);
		});
	});

	it("should handle overlapping activities on the same day and time", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({ id: "act-1", sport: "Futsal", level: "Sub-8" }),
			makeActivity({
				id: "act-2",
				sport: "Futsal",

				level: "Sub-10",
				schedule: [{ weekday: "MONDAY", startTime: "17:00", endTime: "18:00" }],
			}),
			makeActivity({
				id: "act-3",
				sport: "Futsal",

				level: "Sub-12",
				schedule: [{ weekday: "MONDAY", startTime: "17:00", endTime: "18:30" }],
			}),
		]);

		render(<AdminSchedulesPage />);

		await waitFor(() => {
			expect(screen.getByText("Sub-8")).toBeInTheDocument();
		});
		expect(screen.getByText("Sub-10")).toBeInTheDocument();
		expect(screen.getByText("Sub-12")).toBeInTheDocument();
	});

	it("should auto-adapt time range based on activities", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({
				id: "act-1",
				schedule: [{ weekday: "MONDAY", startTime: "09:30", endTime: "10:30" }],
			}),
		]);

		render(<AdminSchedulesPage />);

		await waitFor(() => {
			expect(screen.getByText("09:00")).toBeInTheDocument();
		});
		expect(screen.queryByText("07:00")).not.toBeInTheDocument();
		expect(screen.queryByText("12:00")).not.toBeInTheDocument();
	});

	it("should fetch activities for the active season only", async () => {
		mockFetchSeasons.mockResolvedValue([
			{ id: "s1", name: "2025/2026", active: false },
			ACTIVE_SEASON,
		]);
		mockFetchAdminActivities.mockResolvedValue([]);

		render(<AdminSchedulesPage />);

		await waitFor(() => {
			expect(mockFetchAdminActivities).toHaveBeenCalledWith("2026/2027");
		});
	});

	it("should handle activity with no coach without crashing", async () => {
		const user = userEvent.setup();
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([makeActivity({ id: "act-1", coach: null })]);

		render(<AdminSchedulesPage />);

		await waitFor(() => {
			expect(screen.getByText("Petizes")).toBeInTheDocument();
		});
		const block = screen.getByText("Petizes").closest("[class*='absolute overflow-visible']");
		const hoverTarget = block?.querySelector("[class*='absolute inset-0']");
		await user.hover(hoverTarget!);
		expect(screen.getByText("A definir")).toBeInTheDocument();
	});

	it("should handle activity with a note", async () => {
		const user = userEvent.setup();
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({ id: "act-1", note: "Inscrições limitadas" }),
		]);

		render(<AdminSchedulesPage />);

		await waitFor(() => {
			expect(screen.getByText("Petizes")).toBeInTheDocument();
		});
		const block = screen.getByText("Petizes").closest("[class*='absolute overflow-visible']");
		const hoverTarget = block?.querySelector("[class*='absolute inset-0']");
		await user.hover(hoverTarget!);
		expect(screen.getByText(/Inscrições limitadas/)).toBeInTheDocument();
	});

	it("should not call fetchAdminActivities when there is no active season", async () => {
		mockFetchSeasons.mockResolvedValue([{ id: "s1", name: "2025/2026", active: false }]);

		render(<AdminSchedulesPage />);

		await waitFor(() => {
			expect(screen.getByText("Horários")).toBeInTheDocument();
		});
		expect(mockFetchAdminActivities).not.toHaveBeenCalled();
	});

	it("should show fallback time range (8-20) when no activities match filter", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({
				id: "act-1",
				location: "Sala Xadrez",
				schedule: [{ weekday: "MONDAY", startTime: "10:00", endTime: "11:00" }],
			}),
		]);

		render(<AdminSchedulesPage />);

		await waitFor(() => {
			// Default PAVILHAO filter active, no match → fallback range starts at 08:00
			expect(screen.getByText("08:00")).toBeInTheDocument();
		});
	});

	it("should display multi-select filter with correct count", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({ id: "act-1", sport: "Futsal" }),
			makeActivity({
				id: "act-2",
				sport: "Voleibol",

				level: "Sub-14",
				schedule: [{ weekday: "TUESDAY", startTime: "18:00", endTime: "19:30" }],
			}),
		]);

		render(<AdminSchedulesPage />);

		await waitFor(() => {
			// Sport filter shows "Todos (2)" since nothing selected
			expect(screen.getByText("Todos (2)")).toBeInTheDocument();
		});
		// Location filter shows "Pavilhão" since 1 item selected
		expect(screen.getAllByText("Pavilhão").length).toBeGreaterThan(0);
	});

	it("should show grayish legend for unselected locations", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({ id: "act-1", location: "Pavilhão" }),
			makeActivity({
				id: "act-2",
				location: "Sala Xadrez",
				schedule: [{ weekday: "TUESDAY", startTime: "10:00", endTime: "11:00" }],
			}),
		]);

		render(<AdminSchedulesPage />);

		await waitFor(() => {
			expect(screen.getByText("Petizes")).toBeInTheDocument();
		});

		// Sala Xadrez legend button should have grayish styling (not active)
		const salaXadrezButtons = screen.getAllByRole("button", { name: "Sala Xadrez" });
		const legendButton = salaXadrezButtons.find((btn) => btn.className.includes("border-outline"));
		expect(legendButton).toBeDefined();
	});
});

describe("AdminSchedules filters", () => {
	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
	});

	it("gives the clear button the height of the filters", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([makeActivity()]);
		render(<AdminSchedulesPage />);

		const clear = await screen.findByRole("button", { name: "Limpar filtros" });

		expect(clear).toHaveClass("min-h-11");
	});
});

describe("AdminSchedules on a touch screen", () => {
	const original = window.matchMedia;
	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
		window.matchMedia = original;
	});

	function stubTouch() {
		window.matchMedia = vi.fn(
			(query: string) =>
				({
					matches: query === TOUCH_QUERY,
					media: query,
					addEventListener: vi.fn(),
					removeEventListener: vi.fn(),
				}) as unknown as MediaQueryList,
		);
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([makeActivity({ level: "Petizes" })]);
	}

	it("opens a sheet with the block details on tap", async () => {
		stubTouch();
		const user = userEvent.setup();
		render(<AdminSchedulesPage />);

		await user.click(await screen.findByRole("button", { name: "Futsal — Petizes" }));

		expect(screen.getByRole("dialog", { name: "Futsal — Petizes" })).toHaveTextContent(
			"Treinador:",
		);
	});

	it("closes the sheet", async () => {
		stubTouch();
		const user = userEvent.setup();
		render(<AdminSchedulesPage />);
		await user.click(await screen.findByRole("button", { name: "Futsal — Petizes" }));

		await user.keyboard("{Escape}");

		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});
});

describe("AdminSchedules on a phone", () => {
	const original = window.matchMedia;
	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
		window.matchMedia = original;
	});

	it("shows one weekday at a time, picked from the day chips", async () => {
		// Given: a phone-width screen and activities on Monday and Wednesday
		window.matchMedia = vi.fn(
			(query: string) =>
				({
					matches: query === PHONE_QUERY,
					media: query,
					addEventListener: vi.fn(),
					removeEventListener: vi.fn(),
				}) as unknown as MediaQueryList,
		);
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({ id: "mon", level: "Petizes" }),
			makeActivity({
				id: "wed",
				level: "Juvenis",
				schedule: [{ weekday: "WEDNESDAY", startTime: "18:00", endTime: "19:00" }],
			}),
		]);
		const user = userEvent.setup();
		render(<AdminSchedulesPage />);

		// When
		await user.click(await screen.findByRole("radio", { name: "Segunda" }));

		// Then: Monday only
		expect(screen.getByText("Petizes")).toBeInTheDocument();
		expect(screen.queryByText("Juvenis")).not.toBeInTheDocument();

		// When
		await user.click(screen.getByRole("radio", { name: "Quarta" }));

		// Then: Wednesday only
		expect(screen.getByText("Juvenis")).toBeInTheDocument();
		expect(screen.queryByText("Petizes")).not.toBeInTheDocument();
	});
});
