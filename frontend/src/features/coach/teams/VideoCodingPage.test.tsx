import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VideoCodingPage } from "./VideoCodingPage";

const hook = vi.hoisted(() => ({
	record: vi.fn(),
	acquire: vi.fn(),
	undoLast: vi.fn(),
	state: { holding: true },
}));
vi.mock("../live/useLiveGame", () => ({
	useLiveGame: () => ({
		loading: false,
		events: [],
		holding: hook.state.holding,
		record: hook.record,
		acquire: hook.acquire,
		undoLast: hook.undoLast,
	}),
}));
vi.mock("@/api/coachGames", () => ({
	fetchCallUp: vi.fn().mockResolvedValue({ players: [] }),
}));
vi.mock("@/api/coachGameExtras", () => ({
	fetchMedia: vi.fn().mockResolvedValue([{ kickoffOffsetSeconds: 270 }]),
}));
vi.mock("./TeamContext", () => ({
	useTeamContext: () => ({ teamId: "t", teamName: "Iniciados A" }),
}));
vi.mock("./GameContext", () => ({
	useGame: () => ({
		event: {
			id: "g",
			game: {
				opponent: "GD Vilar",
				halfMinutes: 25,
				analysisMode: "SIMPLE",
				recordPlayers: false,
			},
		},
	}),
}));

afterEach(cleanup);

describe("VideoCodingPage", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		hook.state.holding = true;
	});

	it("places a line at the game's clock for that point of the video", async () => {
		render(<VideoCodingPage />);
		await waitFor(() =>
			expect((screen.getByLabelText(/apito/) as HTMLInputElement).value).toBe("4:30"),
		);
		await userEvent.type(screen.getByLabelText(/Tempo no vídeo/), "16:30");
		expect(screen.getByText(/12:00/)).toBeTruthy();
		await userEvent.click(screen.getByRole("button", { name: "Iniciados A" }));
		await userEvent.click(screen.getByRole("button", { name: "Canto" }));
		await userEvent.click(screen.getByRole("button", { name: "Direito" }));
		expect(hook.record.mock.calls[0]?.[0][0]).toMatchObject({
			type: "CORNER",
			half: 1,
			second: 720,
		});
	});

	it("waits for a time before recording, and for the device to take the game", async () => {
		hook.state.holding = false;
		render(<VideoCodingPage />);
		await userEvent.click(screen.getByRole("button", { name: "Começar a registar" }));
		expect(hook.acquire).toHaveBeenCalled();
		expect(screen.getByText(/Indique o apito/)).toBeTruthy();
	});
});
