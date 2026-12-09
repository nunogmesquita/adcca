import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ClubPicker } from "./ClubPicker";

const api = vi.hoisted(() => ({
	fetchClubs: vi.fn(),
	createClub: vi.fn(),
}));
vi.mock("@/api/opponentClubs", () => api);

const club = (id: string, name: string) => ({
	id,
	name,
	initials: name.slice(0, 2).toUpperCase(),
	crestUrl: null,
	pavilionName: null,
	pavilionMapsUrl: null,
	games: 0,
	updatedByName: null,
	updatedAt: null,
});

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("ClubPicker", () => {
	it("lists every club, not just the first few", async () => {
		api.fetchClubs.mockResolvedValue(
			Array.from({ length: 20 }, (_, i) => club(`c${i}`, `Clube ${i + 1}`)),
		);
		render(<ClubPicker value={null} onChange={vi.fn()} />);
		expect(await screen.findByRole("button", { name: /Clube 20/ })).toBeInTheDocument();
		expect(screen.getAllByRole("listitem")).toHaveLength(20);
	});

	it("picks a club typed without its accents", async () => {
		api.fetchClubs.mockResolvedValue([club("a", "CF Lamaçães"), club("b", "GD Fontelo")]);
		const onChange = vi.fn();
		render(<ClubPicker value={null} onChange={onChange} />);
		await userEvent.type(screen.getByRole("searchbox", { name: /Adversário/ }), "lamac");
		await userEvent.click(await screen.findByRole("button", { name: /CF Lamaçães/ }));
		expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ id: "a" }));
	});

	it("creates a club that is not on the list yet", async () => {
		api.fetchClubs.mockResolvedValue([club("a", "CF Lamaçães")]);
		api.createClub.mockResolvedValue(club("n", "Fonte Nova AC"));
		const onChange = vi.fn();
		render(<ClubPicker value={null} onChange={onChange} />);
		await userEvent.type(screen.getByRole("searchbox", { name: /Adversário/ }), "Fonte Nova AC");
		await userEvent.click(
			await screen.findByRole("button", { name: "Criar clube “Fonte Nova AC”" }),
		);
		await userEvent.type(
			screen.getByRole("textbox", { name: /Pavilhão habitual/ }),
			"Pavilhão da Fonte",
		);
		await userEvent.click(screen.getByRole("button", { name: "Criar clube" }));
		await waitFor(() =>
			expect(api.createClub).toHaveBeenCalledWith({
				name: "Fonte Nova AC",
				pavilionName: "Pavilhão da Fonte",
				pavilionMapsUrl: null,
			}),
		);
		expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ id: "n" }));
	});

	it("refuses a map link that is not https", async () => {
		api.fetchClubs.mockResolvedValue([]);
		render(<ClubPicker value={null} onChange={vi.fn()} />);
		await userEvent.type(screen.getByRole("searchbox", { name: /Adversário/ }), "Novo");
		await userEvent.click(await screen.findByRole("button", { name: /Criar clube/ }));
		await userEvent.type(screen.getByRole("textbox", { name: /Google Maps/ }), "http://x");
		expect(screen.getByText("O link tem de começar por https://.")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Criar clube" })).toBeDisabled();
	});

	it("shows the picked club and lets it be changed", async () => {
		api.fetchClubs.mockResolvedValue([]);
		const onChange = vi.fn();
		render(<ClubPicker value={{ id: "a", name: "CF Lamaçães" }} onChange={onChange} />);
		expect(screen.getByText("CF Lamaçães")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Trocar" }));
		expect(onChange).toHaveBeenCalledWith(null);
	});
});
