import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { GameSnapshot } from "../liveSnapshot";
import { OfflineReadyPanel } from "./OfflineReadyPanel";

vi.mock("@/auth/AuthContext", () => ({
	useAuth: () => ({ user: { sessionEndsAt: Date.parse("2026-11-07T21:30:00Z") } }),
}));

const snapshot = {
	players: [
		{ id: "a", name: "Ana", jerseyNumber: 7 },
		{ id: "b", name: "Rui", jerseyNumber: 9 },
	],
} as GameSnapshot;

const show = (props: Partial<Parameters<typeof OfflineReadyPanel>[0]> = {}) =>
	render(
		<OfflineReadyPanel
			snapshot={snapshot}
			appSaved
			saving={false}
			ready
			onRefresh={vi.fn()}
			{...props}
		/>,
	);

describe("OfflineReadyPanel", () => {
	afterEach(cleanup);

	it("shows the game is ready, with what is saved and when the session ends", () => {
		show();
		expect(screen.getByText("Pronto para jogar sem rede")).toBeInTheDocument();
		expect(screen.getByText("Convocatória de 2 jogadores")).toBeInTheDocument();
		expect(screen.getByText(/Sessão válida até às 21h30/)).toBeInTheDocument();
	});

	it("says so when it is not ready yet", () => {
		show({ snapshot: null, ready: false });
		expect(screen.getByText("Ainda não está pronto para jogar sem rede")).toBeInTheDocument();
	});

	it("saves again on request", async () => {
		const onRefresh = vi.fn();
		show({ onRefresh });
		await userEvent.click(screen.getByText("Jogo sem rede"));
		await userEvent.click(screen.getByRole("button", { name: "Atualizar agora" }));
		expect(onRefresh).toHaveBeenCalled();
	});
});
