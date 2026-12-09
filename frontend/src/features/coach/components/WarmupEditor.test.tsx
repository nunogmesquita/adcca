import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Warmup } from "@/api/coachWarmup";
import { WarmupEditor } from "./WarmupEditor";

const api = vi.hoisted(() => ({
	fetchWarmup: vi.fn(),
	saveWarmup: vi.fn(),
	deleteWarmupOverride: vi.fn(),
	fetchWarmupSources: vi.fn(),
	importWarmup: vi.fn(),
}));
vi.mock("@/api/coachWarmup", () => api);
vi.mock("../teams/TeamContext", () => ({
	useTeamContext: () => ({ teamName: "Iniciados A" }),
}));

afterEach(cleanup);

const warmup = (over: Partial<Warmup> = {}): Warmup => ({
	exists: true,
	override: false,
	version: 2,
	content: {
		field: [{ title: "Ativar", text: null, minutes: 4, sourceExerciseId: null, joined: false }],
		goalkeeper: [],
	},
	...over,
});

describe("WarmupEditor", () => {
	beforeEach(() => vi.clearAllMocks());

	it("imports another team's warm-up, warning that it replaces the team's own", async () => {
		api.fetchWarmup.mockResolvedValue(warmup());
		api.fetchWarmupSources.mockResolvedValue([
			{
				teamId: "o",
				teamName: "Juvenis A",
				level: "JUVENIS",
				season: "2025/2026",
				coaches: ["Ana"],
			},
		]);
		const imported = warmup({ version: 3 });
		imported.content.field[0] = { ...imported.content.field[0], title: "Do outro" } as never;
		api.importWarmup.mockResolvedValue(imported);
		render(<WarmupEditor teamId="t1" />);
		await userEvent.click(await screen.findByRole("button", { name: "Importar de outra equipa" }));
		await userEvent.click(await screen.findByRole("radio", { name: /Juvenis A/ }));
		expect(screen.getByText("Substitui o aquecimento desta equipa.")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Importar" }));
		await waitFor(() => expect(api.importWarmup).toHaveBeenCalledWith("t1", "o"));
		expect((await screen.findAllByText("Do outro, 4 min")).length).toBeGreaterThan(0);
	});

	it("does not offer an import on a game's own warm-up", async () => {
		api.fetchWarmup.mockResolvedValue(warmup());
		render(<WarmupEditor teamId="t1" eventId="g1" />);
		await screen.findAllByText("Ativar, 4 min");
		expect(screen.queryByRole("button", { name: "Importar de outra equipa" })).toBeNull();
	});

	it("says when it is only the suggestion, and saving it makes it the team's", async () => {
		api.fetchWarmup.mockResolvedValue(warmup({ exists: false, version: null }));
		api.saveWarmup.mockResolvedValue(warmup());
		render(<WarmupEditor teamId="t" />);
		expect(await screen.findByText(/aquecimento sugerido/)).toBeTruthy();
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
		await waitFor(() => expect(api.saveWarmup).toHaveBeenCalled());
	});

	it("has nothing to save until something changes", async () => {
		api.fetchWarmup.mockResolvedValue(warmup());
		render(<WarmupEditor teamId="t" />);
		expect((await screen.findByRole("button", { name: "Guardar" })).hasAttribute("disabled")).toBe(
			true,
		);
	});

	it("takes a game back to the team's warm-up", async () => {
		api.fetchWarmup.mockResolvedValueOnce(warmup({ override: true }));
		api.fetchWarmup.mockResolvedValueOnce(warmup());
		api.deleteWarmupOverride.mockResolvedValue(undefined);
		render(<WarmupEditor teamId="t" eventId="e1" />);
		await userEvent.click(await screen.findByRole("button", { name: "Usar o da equipa" }));
		await waitFor(() => expect(api.deleteWarmupOverride).toHaveBeenCalledWith("t", "e1"));
		expect(await screen.findByText(/valem só para este jogo/)).toBeTruthy();
	});
});
