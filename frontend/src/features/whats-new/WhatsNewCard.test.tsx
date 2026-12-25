import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { todayIso } from "@/utils/dateUtils";
import type { WhatsNewEntry } from "./entries";
import { WhatsNewButton } from "./WhatsNewButton";
import { WhatsNewCard } from "./WhatsNewCard";
import { WhatsNewProvider } from "./WhatsNewContext";

const list = vi.hoisted(() => ({ entries: [] as WhatsNewEntry[] }));
vi.mock("./entries", () => ({
	get WHATS_NEW() {
		return list.entries;
	},
}));
const api = vi.hoisted(() => ({ fetchLastRead: vi.fn(), saveLastRead: vi.fn() }));
vi.mock("@/api/whatsNew", () => api);

const entry = (id: number): WhatsNewEntry => ({
	id,
	date: todayIso(),
	portal: "PARENT",
	title: `Novidade ${id}`,
	text: "Texto.",
});

beforeEach(() => {
	list.entries = [entry(3), entry(2), entry(1)];
	api.fetchLastRead.mockResolvedValue(0);
	api.saveLastRead.mockResolvedValue(undefined);
});
afterEach(() => {
	cleanup();
	vi.resetAllMocks();
});

async function show(path = "/encarregado") {
	render(
		<MemoryRouter initialEntries={[path]}>
			<WhatsNewProvider reader={{ portal: "PARENT", mainGuardian: true }}>
				<WhatsNewButton />
				<WhatsNewCard home="/encarregado" />
			</WhatsNewProvider>
		</MemoryRouter>,
	);
	await act(async () => {});
}
const card = () => screen.queryByRole("complementary", { name: "Temos novidades!" });

describe("WhatsNewCard", () => {
	it("names the newest entry and how many more, and opens the button's list", async () => {
		await show();

		fireEvent.click(screen.getByRole("button", { name: /Novidade 3 e mais\s2/ }));

		expect(screen.getAllByRole("listitem")).toHaveLength(3);
		expect(card()).toBeNull();
		expect(api.saveLastRead).toHaveBeenCalledExactlyOnceWith("PARENT", 3);
	});

	it("names a single entry alone", async () => {
		api.fetchLastRead.mockResolvedValue(2);
		await show("/encarregado/");

		expect(card()).toHaveTextContent("Novidade 3");
		expect(card()).not.toHaveTextContent("e mais");
	});

	it("closing it reads everything: the card and the dot go", async () => {
		await show();

		fireEvent.click(screen.getByRole("button", { name: "Fechar novidades" }));

		expect(card()).toBeNull();
		expect(screen.queryByRole("listitem")).toBeNull();
		expect(screen.getByRole("button", { name: "Novidades" })).toBeInTheDocument();
		expect(api.saveLastRead).toHaveBeenCalledExactlyOnceWith("PARENT", 3);
	});

	it("is only on Início", async () => {
		await show("/encarregado/agenda");

		expect(card()).toBeNull();
		expect(screen.getByRole("button", { name: "Novidades, há novas por ler" })).toBeVisible();
	});

	it("is not there with nothing new", async () => {
		api.fetchLastRead.mockResolvedValue(3);
		await show();

		expect(card()).toBeNull();
	});
});
