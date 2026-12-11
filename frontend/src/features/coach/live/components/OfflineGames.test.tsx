import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ev } from "../liveFixtures";
import { MemoryPendingStore, type PendingStore } from "../liveQueue";
import type { GameSnapshot } from "../liveSnapshot";
import { OfflineGames } from "./OfflineGames";

const queue = vi.hoisted(() => ({ store: null as PendingStore | null }));
vi.mock("../liveQueue", async (original) => {
	const actual = await original<typeof import("../liveQueue")>();
	return { ...actual, liveStore: () => queue.store };
});

const snapshot = {
	gameId: "g1",
	teamId: "t1",
	teamName: "Iniciados A",
	event: {
		startsAt: "2099-11-07T11:00:00Z",
		endsAt: "2099-11-07T12:30:00Z",
		game: { homeAway: "AWAY", opponent: "GD Vilar" },
	},
} as GameSnapshot;

const show = () =>
	render(
		<MemoryRouter>
			<OfflineGames />
		</MemoryRouter>,
	);

describe("OfflineGames", () => {
	beforeEach(() => {
		queue.store = new MemoryPendingStore();
	});

	it("shows nothing when no game is saved here", async () => {
		const { container } = show();
		await new Promise((resolve) => setTimeout(resolve));
		expect(container).toBeEmptyDOMElement();
	});

	it("links straight to the live screen, saying how much is waiting", async () => {
		await queue.store?.saveSnapshot(snapshot);
		await queue.store?.add("g1", ev({ type: "GOAL" }));
		show();
		const link = await screen.findByRole("link", { name: /GD Vilar x ADCCA/ });
		expect(link).toHaveAttribute("href", "/treinador/equipas/t1/jogos/g1/ao-vivo");
		expect(link).toHaveTextContent("1 por enviar");
	});

	it("says what the list is for, with a tip that explains it", async () => {
		await queue.store?.saveSnapshot(snapshot);
		show();
		expect(
			await screen.findByText("Abrem sem internet, para registar o jogo no pavilhão."),
		).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: /Jogos guardados neste aparelho/ }));
		expect(await screen.findByText(/a app guarda uma cópia neste aparelho/)).toBeInTheDocument();
	});
});
