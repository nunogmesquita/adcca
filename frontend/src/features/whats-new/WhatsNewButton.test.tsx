import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toIsoDate } from "@/utils/dateUtils";
import type { WhatsNewEntry } from "./entries";
import { WhatsNewButton } from "./WhatsNewButton";
import { WhatsNewProvider } from "./WhatsNewContext";
import type { WhatsNewReader } from "./whatsNew";

const list = vi.hoisted(() => ({ entries: [] as WhatsNewEntry[] }));
vi.mock("./entries", () => ({
	get WHATS_NEW() {
		return list.entries;
	},
}));
const api = vi.hoisted(() => ({ fetchLastRead: vi.fn(), saveLastRead: vi.fn() }));
vi.mock("@/api/whatsNew", () => api);

const daysAgo = (days: number) => {
	const day = new Date();
	day.setDate(day.getDate() - days);
	return toIsoDate(day);
};
const entry = (id: number, over: Partial<WhatsNewEntry> = {}): WhatsNewEntry => ({
	id,
	date: daysAgo(1),
	portal: "COACH",
	title: `Novidade ${id}`,
	text: "Texto.",
	...over,
});
const coach: WhatsNewReader = { portal: "COACH", sports: [] };

beforeEach(() => {
	list.entries = [
		entry(3, { link: { label: "Ver as equipas", to: "/treinador/equipas" } }),
		entry(2),
	];
	api.fetchLastRead.mockResolvedValue(2);
	api.saveLastRead.mockResolvedValue(undefined);
});
afterEach(() => {
	cleanup();
	vi.resetAllMocks();
});

async function show(reader: WhatsNewReader | null = coach) {
	render(
		<MemoryRouter>
			<WhatsNewProvider reader={reader}>
				<WhatsNewButton />
			</WhatsNewProvider>
		</MemoryRouter>,
	);
	await act(async () => {});
}
const quiet = () => screen.findByRole("button", { name: "Novidades" });
const withDot = () => screen.findByRole("button", { name: "Novidades, há novas por ler" });

describe("WhatsNewButton", () => {
	it("is not there while there is no entry for this person", async () => {
		list.entries = [entry(1, { portal: "ADMIN" })];
		await show();

		expect(screen.queryByRole("button")).toBeNull();
		expect(api.fetchLastRead).not.toHaveBeenCalled();
	});

	it("waits until it is known who is looking", async () => {
		await show(null);

		expect(screen.queryByRole("button")).toBeNull();
		expect(api.fetchLastRead).not.toHaveBeenCalled();
	});

	it("opening the list reads it, and marks what was new until it closes", async () => {
		await show();
		fireEvent.click(await withDot());

		expect(api.saveLastRead).toHaveBeenCalledExactlyOnceWith("COACH", 3);
		const [first, second] = screen.getAllByRole("listitem");
		expect(within(first!).getByRole("img", { name: "Nova" })).toBeInTheDocument();
		expect(within(second!).queryByRole("img")).toBeNull();
		expect(screen.getByRole("region", { name: "Novidades" })).toHaveFocus();

		fireEvent.click(screen.getByRole("button", { name: "Fechar novidades" }));
		expect(await quiet()).toHaveFocus();
		fireEvent.click(await quiet());
		expect(screen.queryByRole("img", { name: "Nova" })).toBeNull();
		expect(api.saveLastRead).toHaveBeenCalledTimes(1);
	});

	it("closes with Escape and when a link is followed", async () => {
		await show();
		fireEvent.click(await withDot());
		fireEvent.keyDown(document, { key: "Escape" });
		expect(screen.queryByRole("list")).toBeNull();

		fireEvent.click(await quiet());
		const link = screen.getByRole("link", { name: "Ver as equipas" });
		expect(link).toHaveAttribute("href", "/treinador/equipas");
		fireEvent.click(link);
		expect(screen.queryByRole("list")).toBeNull();
	});

	it("has no dot when everything was read, or is too old to be new", async () => {
		api.fetchLastRead.mockResolvedValue(3);
		await show();
		expect(await quiet()).toBeInTheDocument();
		cleanup();

		list.entries = [entry(3, { date: daysAgo(61) })];
		api.fetchLastRead.mockClear();
		await show();
		expect(await quiet()).toBeInTheDocument();
		expect(api.fetchLastRead).not.toHaveBeenCalled();
	});

	it("still shows the list, without a dot or an error, when the server does not answer", async () => {
		api.fetchLastRead.mockRejectedValue(new Error("sem rede"));
		api.saveLastRead.mockRejectedValue(new Error("sem rede"));
		await show();

		fireEvent.click(await quiet());

		expect(screen.getAllByRole("listitem")).toHaveLength(2);
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("a slow answer does not bring the dot back after the list was opened", async () => {
		let answer: (read: number) => void = () => undefined;
		api.fetchLastRead.mockReturnValue(
			new Promise<number>((resolve) => {
				answer = resolve;
			}),
		);
		await show();
		fireEvent.click(await quiet());
		fireEvent.keyDown(document, { key: "Escape" });
		await act(async () => answer(0));

		await waitFor(() => expect(screen.getByRole("button", { name: "Novidades" })).toBeVisible());
	});
});
