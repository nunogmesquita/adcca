import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PortalAthlete } from "@/api/parentPortal";
import { ParentChildPage } from "./ParentChildPage";

const api = vi.hoisted(() => ({
	fetchPortalAthlete: vi.fn(),
	fetchPortalAttendance: vi.fn(),
	fetchPortalEquipmentOrders: vi.fn(),
	deletePortalDocument: vi.fn(),
}));
vi.mock("@/api/parentPortal", async (original) => ({
	...(await original<typeof import("@/api/parentPortal")>()),
	...api,
}));
vi.mock("../layout/ParentPortalContext", () => ({
	useParentPortal: () => ({ me: { activeSeason: "2026/2027" }, reload: vi.fn() }),
}));

const child = {
	id: "at1",
	version: 1,
	name: "Tomás Silva",
	birthDate: "2016-03-03",
	photoUrl: null,
	gender: "M",
	schoolYear: null,
	nif: null,
	cc: null,
	ccValidity: "2027-11-24",
	address: null,
	zipCode: null,
	city: null,
	phone: null,
	archived: false,
	enrollments: [],
	teams: [],
	emd: { status: "MISSING", expiresOn: null, applies: false },
	consents: { image: false, givenAt: null },
	measurements: { height: null, weight: null },
	documents: [
		{ id: "d1", docType: "PHOTO", uploadedAt: null, downloadUrl: "https://files.test/foto.jpg" },
		{
			id: "d2",
			docType: "CITIZEN_CARD",
			uploadedAt: null,
			downloadUrl: "https://files.test/cc.pdf",
		},
	],
} as unknown as PortalAthlete;

beforeEach(() => {
	api.fetchPortalAthlete.mockResolvedValue(child);
	api.fetchPortalAttendance.mockResolvedValue({ months: [], sessions: [] });
	api.fetchPortalEquipmentOrders.mockResolvedValue([]);
	api.deletePortalDocument.mockResolvedValue(undefined);
});
afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

async function show() {
	render(
		<MemoryRouter initialEntries={["/encarregado/filhos/at1"]}>
			<Routes>
				<Route path="/encarregado/filhos/:id" element={<ParentChildPage />} />
			</Routes>
		</MemoryRouter>,
	);
	return (await screen.findByText("Fotografia")).closest("li") as HTMLElement;
}

describe("ParentChildPage documents", () => {
	it("lets the parent open what was handed in", async () => {
		const photo = await show();

		expect(within(photo).getByRole("link", { name: /Descarregar/ })).toHaveAttribute(
			"href",
			"https://files.test/foto.jpg",
		);
	});

	it("removes a document after asking, and reloads the athlete", async () => {
		const user = userEvent.setup();
		const photo = await show();

		await user.click(within(photo).getByRole("button", { name: /Eliminar/ }));
		const dialog = await screen.findByRole("dialog");
		expect(dialog).toHaveTextContent(/Eliminar documento/);
		await user.click(within(dialog).getByRole("button", { name: "Eliminar" }));

		await waitFor(() => expect(api.deletePortalDocument).toHaveBeenCalledWith("at1", "d1"));
		await waitFor(() => expect(api.fetchPortalAthlete).toHaveBeenCalledTimes(2));
	});
});

describe("ParentChildPage for a co-guardian", () => {
	it("explains the role and hides renewing and ordering", async () => {
		api.fetchPortalAthlete.mockResolvedValue({ ...child, role: "CO" });
		await show();

		expect(screen.getByText(/Acompanha Tomás Silva como co-encarregado/)).toBeInTheDocument();
		expect(screen.queryByRole("link", { name: /Renovar/ })).toBeNull();
		expect(screen.queryByRole("link", { name: /Encomendar/ })).toBeNull();
	});

	it("tells the main guardian who else follows the child", async () => {
		api.fetchPortalAthlete.mockResolvedValue({
			...child,
			role: "MAIN",
			coGuardians: ["Rui Costa"],
		});
		await show();

		expect(screen.getByText("Também acompanham no portal: Rui Costa.")).toBeInTheDocument();
	});
});

describe("ParentChildPage siblings", () => {
	it("lists the brothers and sisters the guardian follows, each opening their page", async () => {
		api.fetchPortalAthlete.mockResolvedValue({
			...child,
			siblings: [{ id: "at2", name: "Rita Silva", photoUrl: null }],
		});
		await show();

		expect(screen.getByRole("heading", { name: /Irmãos/ })).toBeInTheDocument();
		expect(screen.getByRole("link", { name: /Rita Silva/ })).toHaveAttribute(
			"href",
			"/encarregado/filhos/at2",
		);
	});

	it("shows no siblings section for an only child", async () => {
		api.fetchPortalAthlete.mockResolvedValue({ ...child, siblings: [] });
		await show();
		expect(screen.queryByRole("heading", { name: /Irmãos/ })).not.toBeInTheDocument();
	});
});
