import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AthleteDetail } from "@/api/athletes";
import { SiblingsSection } from "./SiblingsSection";

const api = vi.hoisted(() => ({
	linkSibling: vi.fn(),
	unlinkSibling: vi.fn(),
	searchAthletesAdmin: vi.fn(),
}));
vi.mock("@/api/athletes", () => api);

const ana = { id: "s1", name: "Ana Ramos", birthDate: "2018-01-02", gender: "F" };
const vicente = { id: "s2", name: "Vicente Ramos", birthDate: "2020-07-19", gender: "M" };
const athlete = { id: "a1", name: "Tomás Ramos", siblings: [ana] } as AthleteDetail;

beforeEach(() => {
	vi.clearAllMocks();
	api.searchAthletesAdmin.mockResolvedValue([ana, vicente, athlete]);
});
afterEach(cleanup);

function show() {
	const onUpdate = vi.fn();
	render(
		<MemoryRouter>
			<SiblingsSection athlete={athlete} onUpdate={onUpdate} />
		</MemoryRouter>,
	);
	return onUpdate;
}

async function pickVicente() {
	await userEvent.click(screen.getByRole("button", { name: "Ligar irmão/ã" }));
	expect(screen.getByRole("combobox")).toHaveFocus();
	await userEvent.keyboard("ramos");
	await userEvent.click(await screen.findByText("Vicente Ramos"));
	return screen.findByRole("dialog");
}

describe("SiblingsSection", () => {
	it("links one found by the search, after asking", async () => {
		const linked = { ...athlete, siblings: [ana, vicente] };
		api.linkSibling.mockResolvedValue(linked);
		const onUpdate = show();

		const dialog = await pickVicente();
		expect(within(dialog).getByText(/ligar Vicente Ramos como irmão/)).toBeInTheDocument();
		await userEvent.click(within(dialog).getByRole("button", { name: "Ligar" }));

		await waitFor(() => expect(onUpdate).toHaveBeenCalledWith(linked));
		expect(api.linkSibling).toHaveBeenCalledWith("a1", "s2");
		expect(screen.queryByRole("combobox")).toBeNull();
	});

	it("does not offer the athlete or a sibling already linked", async () => {
		show();

		await userEvent.click(screen.getByRole("button", { name: "Ligar irmão/ã" }));
		await userEvent.type(screen.getByRole("combobox"), "ramos");
		await screen.findByText("Vicente Ramos");

		expect(screen.getAllByRole("option")).toHaveLength(1);
	});

	it("says why a link could not be made, and keeps the search open", async () => {
		api.linkSibling.mockRejectedValue(new Error("Já são irmãos"));
		show();

		const dialog = await pickVicente();
		await userEvent.click(within(dialog).getByRole("button", { name: "Ligar" }));

		expect(await screen.findByRole("alert")).toHaveTextContent("Já são irmãos");
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(screen.getByRole("combobox")).toBeInTheDocument();
	});

	it("removes a link after asking", async () => {
		const alone = { ...athlete, siblings: [] };
		api.unlinkSibling.mockResolvedValue(alone);
		const onUpdate = show();

		await userEvent.click(screen.getByRole("button", { name: "Remover ligação" }));
		await userEvent.click(
			within(await screen.findByRole("dialog")).getByRole("button", { name: "Remover" }),
		);

		await waitFor(() => expect(onUpdate).toHaveBeenCalledWith(alone));
		expect(api.unlinkSibling).toHaveBeenCalledWith("a1", "s1");
	});
});
