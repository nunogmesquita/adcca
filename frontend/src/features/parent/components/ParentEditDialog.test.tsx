import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/http";
import { type PortalMe, updatePortalMe } from "@/api/parentPortal";
import { ParentEditDialog } from "./ParentEditDialog";

// Data the screen loads on the side, not what these tests are about: it fails as it would offline.
vi.mock("@/api/client", async (original) => ({
	...(await original<typeof import("@/api/client")>()),
	fetchActiveSeason: vi.fn().mockRejectedValue(new Error("not under test")),
}));

vi.mock("@/api/parentPortal", async (original) => ({
	...(await original<typeof import("@/api/parentPortal")>()),
	updatePortalMe: vi.fn(),
}));

afterEach(cleanup);

const me: PortalMe = {
	id: "p",
	version: 3,
	name: "Ana Ferreira",
	email: "ana@exemplo.pt",
	phone: "913000111",
	nif: null,
	cc: null,
	ccValidity: null,
	address: null,
	postalCode: null,
	city: null,
	relation: "MAE",
	whatsAppConsent: true,
	archived: false,
	activeSeason: "2026/2027",
	pendingEmailChange: null,
	children: [],
	alerts: [],
};

describe("ParentEditDialog", () => {
	it("sends the version it loaded and saves", async () => {
		vi.mocked(updatePortalMe).mockResolvedValue(undefined);
		const onSaved = vi.fn();
		render(<ParentEditDialog me={me} onClose={vi.fn()} onSaved={onSaved} />);

		fireEvent.change(screen.getByLabelText(/Telemóvel/), { target: { value: "912345678" } });
		fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

		await screen.findByRole("button", { name: "Guardar" });
		expect(updatePortalMe).toHaveBeenCalledWith(
			expect.objectContaining({ version: 3, phone: "912345678" }),
		);
		expect(onSaved).toHaveBeenCalled();
	});

	it("says the data changed meanwhile when the club saved first", async () => {
		vi.mocked(updatePortalMe).mockRejectedValue(new ApiError("x", 409, "PORTAL_STALE"));
		render(<ParentEditDialog me={me} onClose={vi.fn()} onSaved={vi.fn()} />);

		fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(await screen.findByText(/Os dados foram alterados entretanto/)).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
	});

	it("lets a parent with no child in the club change only contacts", () => {
		render(<ParentEditDialog me={{ ...me, archived: true }} onClose={vi.fn()} onSaved={vi.fn()} />);

		expect(screen.queryByLabelText(/^Nome/)).not.toBeInTheDocument();
		expect(screen.getByText(/só pode alterar os seus contactos/)).toBeInTheDocument();
	});
});
