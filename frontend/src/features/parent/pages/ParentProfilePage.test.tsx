import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PortalMe } from "@/api/parentPortal";
import { ParentProfilePage } from "./ParentProfilePage";

const portal = vi.hoisted(() => ({ me: null as unknown as PortalMe }));

vi.mock("../layout/ParentPortalContext", () => ({
	useParentPortal: () => ({ me: portal.me, reload: vi.fn() }),
}));

afterEach(cleanup);

const me: PortalMe = {
	id: "p",
	version: 3,
	name: "Ana Ferreira",
	email: "ana@exemplo.pt",
	phone: "913000111",
	nif: null,
	cc: "12345678",
	ccValidity: "2030-03-12",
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

describe("ParentProfilePage documents", () => {
	it("lets the guardian send their own Cartão de Cidadão when the club has none", () => {
		portal.me = me;
		render(<ParentProfilePage />);
		expect(screen.getByRole("heading", { name: "Documentos" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: /Enviar/ })).toBeInTheDocument();
	});

	it("shows the card the club has, with its expiry, and offers no delete", () => {
		portal.me = {
			...me,
			ccDocument: {
				id: "d1",
				docType: "CITIZEN_CARD",
				uploadedAt: "2026-11-01T10:00:00Z",
				downloadUrl: "https://s3/cc.pdf",
				fileName: "cc.pdf",
				contentType: "application/pdf",
			},
		};
		render(<ParentProfilePage />);
		expect(screen.getByText(/cc\.pdf · 01\/11\/2026 · Expira a 12\/03\/2030/)).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: /Eliminar/ })).not.toBeInTheDocument();
	});
});
