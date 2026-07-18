import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminSchedules } from "./AdminSchedules";

const mockFetchSeasons = vi.fn();
const mockFetchAdminActivities = vi.fn();

vi.mock("../../api/admin", () => ({
	fetchSeasons: (...args: unknown[]) => mockFetchSeasons(...args),
	fetchAdminActivities: (...args: unknown[]) => mockFetchAdminActivities(...args),
}));

const ACTIVE_SEASON = { id: "s1", name: "2026/2027", active: true };

function makeActivity(
	overrides: Partial<{
		id: string;
		sport: string;
		sportKey: string;
		level: string;
		season: string;
		schedule: { weekday: string; weekdayKey: string; startTime: string; endTime: string }[];
		coach: string | null;
		price: number;
		location: string;
		locationKey: string;
		programKey: string;
		birthYears: number[];
		schoolYears: { key: string; displayName: string }[];
		startDate: string | null;
		note: string | null;
	}> = {},
) {
	return {
		id: "act-1",
		sport: "Futsal",
		sportKey: "FUTSAL",
		level: "Petizes",
		season: "2026/2027",
		schedule: [
			{ weekday: "Segunda-feira", weekdayKey: "MONDAY", startTime: "17:00", endTime: "18:00" },
		],
		coach: "Prof. João",
		price: 27,
		location: "Pavilhão",
		locationKey: "PAVILHAO",
		programKey: "REGULAR",
		birthYears: [2018, 2019],
		schoolYears: [{ key: "ANO_3", displayName: "3.º Ano" }],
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

		render(<AdminSchedules />);

		expect(screen.getByText("A carregar...")).toBeInTheDocument();
	});

	it("should render page title and season subtitle", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([makeActivity()]);

		render(<AdminSchedules />);

		await waitFor(() => {
			expect(screen.getByText("Horários")).toBeInTheDocument();
			expect(screen.getByText(/Época 2026\/2027/)).toBeInTheDocument();
		});
	});

	it("should render weekday headers", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([makeActivity()]);

		render(<AdminSchedules />);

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

		render(<AdminSchedules />);

		await waitFor(() => {
			// "Futsal" appears in dropdown option + calendar block
			expect(screen.getAllByText("Futsal").length).toBeGreaterThanOrEqual(2);
		});
		expect(screen.getByText("Petizes")).toBeInTheDocument();
	});

	it("should show time range in the block", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([makeActivity()]);

		render(<AdminSchedules />);

		await waitFor(() => {
			// Time range appears in block + tooltip
			expect(screen.getAllByText(/17:00.*18:00/).length).toBeGreaterThanOrEqual(1);
		});
	});

	it("should default location filter to Pavilhão", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({ id: "act-1", locationKey: "PAVILHAO", location: "Pavilhão" }),
			makeActivity({
				id: "act-2",
				sport: "Xadrez",
				sportKey: "XADREZ",
				level: "Avançado",
				locationKey: "SALA_XADREZ",
				location: "Sala Xadrez",
				schedule: [
					{ weekday: "Terça-feira", weekdayKey: "TUESDAY", startTime: "15:00", endTime: "16:00" },
				],
			}),
		]);

		render(<AdminSchedules />);

		await waitFor(() => {
			// Futsal appears in dropdown + calendar block
			expect(screen.getAllByText("Futsal").length).toBeGreaterThanOrEqual(2);
		});
		// Xadrez only appears in the sport dropdown option, not in calendar
		const xadrezElements = screen.queryAllByText("Xadrez");
		// Should only be in the option, not in a calendar block
		for (const el of xadrezElements) {
			expect(el.tagName.toLowerCase()).toBe("option");
		}
	});

	it("should filter by sport", async () => {
		const user = userEvent.setup();
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({ id: "act-1", sport: "Futsal", sportKey: "FUTSAL" }),
			makeActivity({
				id: "act-2",
				sport: "Voleibol",
				sportKey: "VOLEIBOL",
				level: "Sub-14",
				schedule: [
					{ weekday: "Terça-feira", weekdayKey: "TUESDAY", startTime: "18:00", endTime: "19:30" },
				],
			}),
		]);

		render(<AdminSchedules />);

		// Both in PAVILHAO, so both visible with default filter
		await waitFor(() => {
			// Voleibol appears in dropdown + calendar block
			expect(screen.getAllByText("Voleibol").length).toBeGreaterThanOrEqual(2);
		});

		// Filter to only Futsal
		const sportSelect = screen.getByLabelText("Modalidade");
		await user.selectOptions(sportSelect, "FUTSAL");

		// Voleibol should only appear in the dropdown option now
		await waitFor(() => {
			const voleibolElements = screen.getAllByText("Voleibol");
			expect(voleibolElements).toHaveLength(1);
			expect(voleibolElements[0]?.tagName.toLowerCase()).toBe("option");
		});
	});

	it("should filter by location", async () => {
		const user = userEvent.setup();
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({ id: "act-1", locationKey: "PAVILHAO", location: "Pavilhão" }),
			makeActivity({
				id: "act-2",
				sport: "Xadrez",
				sportKey: "XADREZ",
				level: "Avançado",
				locationKey: "SALA_XADREZ",
				location: "Sala Xadrez",
				schedule: [
					{
						weekday: "Quarta-feira",
						weekdayKey: "WEDNESDAY",
						startTime: "14:00",
						endTime: "15:00",
					},
				],
			}),
		]);

		render(<AdminSchedules />);

		// Default is PAVILHAO: Futsal in calendar + dropdown, Xadrez only in dropdown
		await waitFor(() => {
			expect(screen.getByText("Petizes")).toBeInTheDocument();
		});

		// Change to Sala Xadrez
		const locationSelect = screen.getByLabelText("Local");
		await user.selectOptions(locationSelect, "SALA_XADREZ");

		await waitFor(() => {
			expect(screen.getByText("Avançado")).toBeInTheDocument();
		});
		expect(screen.queryByText("Petizes")).not.toBeInTheDocument();
	});

	it("should show all locations when filter is cleared", async () => {
		const user = userEvent.setup();
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({ id: "act-1", locationKey: "PAVILHAO", location: "Pavilhão" }),
			makeActivity({
				id: "act-2",
				sport: "Xadrez",
				sportKey: "XADREZ",
				level: "Avançado",
				locationKey: "SALA_XADREZ",
				location: "Sala Xadrez",
				schedule: [
					{
						weekday: "Quarta-feira",
						weekdayKey: "WEDNESDAY",
						startTime: "14:00",
						endTime: "15:00",
					},
				],
			}),
		]);

		render(<AdminSchedules />);

		await waitFor(() => {
			expect(screen.getByText("Petizes")).toBeInTheDocument();
		});

		// Clear the location filter to "Todos"
		const locationSelect = screen.getByLabelText("Local");
		await user.selectOptions(locationSelect, "");

		await waitFor(() => {
			// Both levels now visible in calendar
			expect(screen.getByText("Avançado")).toBeInTheDocument();
		});
		expect(screen.getByText("Petizes")).toBeInTheDocument();
	});

	it("should show Limpar filtros button when a filter is active", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([makeActivity()]);

		render(<AdminSchedules />);

		await waitFor(() => {
			// Default PAVILHAO filter is active, so button should show
			expect(screen.getByText("Limpar filtros")).toBeInTheDocument();
		});
	});

	it("should clear all filters when Limpar filtros is clicked", async () => {
		const user = userEvent.setup();
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({ id: "act-1", locationKey: "PAVILHAO" }),
			makeActivity({
				id: "act-2",
				sport: "Xadrez",
				sportKey: "XADREZ",
				level: "Avançado",
				locationKey: "SALA_XADREZ",
				location: "Sala Xadrez",
				schedule: [
					{
						weekday: "Quarta-feira",
						weekdayKey: "WEDNESDAY",
						startTime: "14:00",
						endTime: "15:00",
					},
				],
			}),
		]);

		render(<AdminSchedules />);

		await waitFor(() => {
			expect(screen.getByText("Limpar filtros")).toBeInTheDocument();
		});

		await user.click(screen.getByText("Limpar filtros"));

		// Now both activities should be visible (no location filter)
		await waitFor(() => {
			expect(screen.getByText("Avançado")).toBeInTheDocument();
		});
		expect(screen.getByText("Petizes")).toBeInTheDocument();
		// The button should disappear because no filters are active
		expect(screen.queryByText("Limpar filtros")).not.toBeInTheDocument();
	});

	it("should render legend with location colors", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({ id: "act-1", locationKey: "PAVILHAO", location: "Pavilhão" }),
			makeActivity({
				id: "act-2",
				locationKey: "SALA_XADREZ",
				location: "Sala Xadrez",
				schedule: [
					{ weekday: "Terça-feira", weekdayKey: "TUESDAY", startTime: "10:00", endTime: "11:00" },
				],
			}),
		]);

		render(<AdminSchedules />);

		await waitFor(() => {
			// Legend shows all locations from activities (not just filtered ones)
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
					{ weekday: "Segunda-feira", weekdayKey: "MONDAY", startTime: "17:00", endTime: "18:00" },
					{
						weekday: "Quarta-feira",
						weekdayKey: "WEDNESDAY",
						startTime: "17:00",
						endTime: "18:00",
					},
				],
			}),
		]);

		render(<AdminSchedules />);

		await waitFor(() => {
			// 1 activity with 2 schedule blocks
			expect(screen.getByText("1 atividade(s) · 2 bloco(s) no horário")).toBeInTheDocument();
		});
	});

	// --- Corner cases ---

	it("should handle empty activity list gracefully", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([]);

		render(<AdminSchedules />);

		await waitFor(() => {
			expect(screen.getByText("0 atividade(s) · 0 bloco(s) no horário")).toBeInTheDocument();
		});
	});

	it("should handle no active season", async () => {
		mockFetchSeasons.mockResolvedValue([{ id: "s1", name: "2025/2026", active: false }]);

		render(<AdminSchedules />);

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
					{ weekday: "Segunda-feira", weekdayKey: "MONDAY", startTime: "17:00", endTime: "18:00" },
					{
						weekday: "Quarta-feira",
						weekdayKey: "WEDNESDAY",
						startTime: "17:00",
						endTime: "18:00",
					},
					{ weekday: "Sexta-feira", weekdayKey: "FRIDAY", startTime: "17:00", endTime: "18:00" },
				],
			}),
		]);

		render(<AdminSchedules />);

		await waitFor(() => {
			// Sport name appears in dropdown option + 3 calendar blocks = 4
			expect(screen.getAllByText("Futsal").length).toBeGreaterThanOrEqual(4);
		});
		// Level appears 3 times (once per block)
		expect(screen.getAllByText("Petizes")).toHaveLength(3);
	});

	it("should handle overlapping activities on the same day and time", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({ id: "act-1", sport: "Futsal", sportKey: "FUTSAL", level: "Sub-8" }),
			makeActivity({
				id: "act-2",
				sport: "Futsal",
				sportKey: "FUTSAL",
				level: "Sub-10",
				schedule: [
					{ weekday: "Segunda-feira", weekdayKey: "MONDAY", startTime: "17:00", endTime: "18:00" },
				],
			}),
			makeActivity({
				id: "act-3",
				sport: "Futsal",
				sportKey: "FUTSAL",
				level: "Sub-12",
				schedule: [
					{ weekday: "Segunda-feira", weekdayKey: "MONDAY", startTime: "17:00", endTime: "18:30" },
				],
			}),
		]);

		render(<AdminSchedules />);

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
				schedule: [
					{ weekday: "Segunda-feira", weekdayKey: "MONDAY", startTime: "09:30", endTime: "10:30" },
				],
			}),
		]);

		render(<AdminSchedules />);

		await waitFor(() => {
			// Should show 09:00 as the start hour (rounded down from 09:30)
			expect(screen.getByText("09:00")).toBeInTheDocument();
		});
		// Should NOT show hours way outside the range
		expect(screen.queryByText("07:00")).not.toBeInTheDocument();
		expect(screen.queryByText("12:00")).not.toBeInTheDocument();
	});

	it("should fetch activities for the active season only", async () => {
		mockFetchSeasons.mockResolvedValue([
			{ id: "s1", name: "2025/2026", active: false },
			ACTIVE_SEASON,
		]);
		mockFetchAdminActivities.mockResolvedValue([]);

		render(<AdminSchedules />);

		await waitFor(() => {
			expect(mockFetchAdminActivities).toHaveBeenCalledWith("2026/2027");
		});
	});

	it("should handle activity with no coach without crashing", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([makeActivity({ id: "act-1", coach: null })]);

		render(<AdminSchedules />);

		await waitFor(() => {
			expect(screen.getByText("Petizes")).toBeInTheDocument();
		});
		// Tooltip contains "A definir" for coach — it's in the DOM (hidden tooltip)
		expect(screen.getByText("A definir")).toBeInTheDocument();
	});

	it("should handle activity with a note", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({ id: "act-1", note: "Inscrições limitadas" }),
		]);

		render(<AdminSchedules />);

		await waitFor(() => {
			expect(screen.getByText("Petizes")).toBeInTheDocument();
		});
		// Note is in the tooltip (rendered in DOM but hidden)
		expect(screen.getByText(/Inscrições limitadas/)).toBeInTheDocument();
	});

	it("should handle activity with unknown location key gracefully", async () => {
		const user = userEvent.setup();
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({ id: "act-1", locationKey: "UNKNOWN_PLACE", location: "Desconhecido" }),
		]);

		render(<AdminSchedules />);

		// Default filter is PAVILHAO, so unknown location is filtered out.
		// Clear the filter to see it
		await waitFor(() => {
			expect(screen.getByLabelText("Local")).toBeInTheDocument();
		});
		await user.selectOptions(screen.getByLabelText("Local"), "");

		await waitFor(() => {
			expect(screen.getByText("Petizes")).toBeInTheDocument();
		});
	});

	it("should combine sport and location filters", async () => {
		const user = userEvent.setup();
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({
				id: "act-1",
				sport: "Futsal",
				sportKey: "FUTSAL",
				level: "Petizes",
				locationKey: "PAVILHAO",
			}),
			makeActivity({
				id: "act-2",
				sport: "Voleibol",
				sportKey: "VOLEIBOL",
				level: "Sub-14",
				locationKey: "PAVILHAO",
				schedule: [
					{ weekday: "Terça-feira", weekdayKey: "TUESDAY", startTime: "18:00", endTime: "19:30" },
				],
			}),
			makeActivity({
				id: "act-3",
				sport: "Futsal",
				sportKey: "FUTSAL",
				level: "Seniores",
				locationKey: "CAMPO_DA_RAMPA",
				location: "Campo da Rampa",
				schedule: [
					{ weekday: "Sexta-feira", weekdayKey: "FRIDAY", startTime: "20:00", endTime: "21:30" },
				],
			}),
		]);

		render(<AdminSchedules />);

		// Default: PAVILHAO — shows Futsal (Petizes) + Voleibol (Sub-14)
		await waitFor(() => {
			expect(screen.getByText("Sub-14")).toBeInTheDocument();
		});
		expect(screen.getByText("Petizes")).toBeInTheDocument();

		// Now also filter by sport = FUTSAL
		await user.selectOptions(screen.getByLabelText("Modalidade"), "FUTSAL");

		await waitFor(() => {
			expect(screen.queryByText("Sub-14")).not.toBeInTheDocument();
		});
		expect(screen.getByText("Petizes")).toBeInTheDocument();
	});

	it("should not call fetchAdminActivities when there is no active season", async () => {
		mockFetchSeasons.mockResolvedValue([{ id: "s1", name: "2025/2026", active: false }]);

		render(<AdminSchedules />);

		await waitFor(() => {
			expect(screen.getByText("Horários")).toBeInTheDocument();
		});
		expect(mockFetchAdminActivities).not.toHaveBeenCalled();
	});

	it("should show fallback time range (8-20) when no activities match filter", async () => {
		mockFetchSeasons.mockResolvedValue([ACTIVE_SEASON]);
		// Activity in SALA_XADREZ, but default filter is PAVILHAO → no blocks visible
		mockFetchAdminActivities.mockResolvedValue([
			makeActivity({
				id: "act-1",
				locationKey: "SALA_XADREZ",
				location: "Sala Xadrez",
				schedule: [
					{ weekday: "Segunda-feira", weekdayKey: "MONDAY", startTime: "10:00", endTime: "11:00" },
				],
			}),
		]);

		render(<AdminSchedules />);

		await waitFor(() => {
			// Fallback range starts at 08:00
			expect(screen.getByText("08:00")).toBeInTheDocument();
		});
	});
});
