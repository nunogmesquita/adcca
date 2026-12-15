import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type PortalAthlete, updatePortalAthlete } from "@/api/parentPortal";
import { ChildEditDialog } from "./ChildEditDialog";

// Data the screen loads on the side, not what these tests are about: it fails as it would offline.
vi.mock("@/api/client", async (original) => ({
	...(await original<typeof import("@/api/client")>()),
	fetchActiveSeason: vi.fn().mockRejectedValue(new Error("not under test")),
}));

vi.mock("@/api/parentPortal", async (original) => ({
	...(await original<typeof import("@/api/parentPortal")>()),
	updatePortalAthlete: vi.fn(),
}));

afterEach(cleanup);

const child = {
	id: "a1",
	version: 4,
	name: "Tomás Ferreira",
	birthDate: "2015-03-02",
	gender: "M",
	schoolYear: "ANO_5",
	nif: null,
	cc: null,
	ccValidity: null,
	address: null,
	zipCode: null,
	city: null,
	phone: null,
	archived: false,
} as unknown as PortalAthlete;

describe("ChildEditDialog", () => {
	it("checks the NIF the same way as the admin forms and does not save a wrong one", async () => {
		render(<ChildEditDialog child={child} onClose={vi.fn()} onSaved={vi.fn()} />);

		fireEvent.change(screen.getByLabelText(/NIF/), { target: { value: "123" } });
		fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(await screen.findByRole("alert")).toBeInTheDocument();
		expect(updatePortalAthlete).not.toHaveBeenCalled();
	});

	it("sends the version it loaded and reports the save", async () => {
		vi.mocked(updatePortalAthlete).mockResolvedValue(undefined);
		const onSaved = vi.fn();
		render(<ChildEditDialog child={child} onClose={vi.fn()} onSaved={onSaved} />);

		fireEvent.change(screen.getByLabelText(/Telemóvel/), { target: { value: "912345678" } });
		fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

		await waitFor(() => expect(onSaved).toHaveBeenCalled());
		expect(updatePortalAthlete).toHaveBeenCalledWith(
			"a1",
			expect.objectContaining({ version: 4, phone: "912345678" }),
		);
	});

	it("sends a passport with its type, and keeps an old CC on file saveable", async () => {
		vi.mocked(updatePortalAthlete).mockResolvedValue(undefined);
		const onSaved = vi.fn();
		render(
			<ChildEditDialog
				child={{ ...child, cc: "12345678 9ZZ2", idDocumentType: "CITIZEN_CARD" }}
				onClose={vi.fn()}
				onSaved={onSaved}
			/>,
		);
		expect(screen.queryByText("N.º do Cartão de Cidadão inválido")).not.toBeInTheDocument();

		fireEvent.click(screen.getByRole("radio", { name: "Passaporte" }));
		fireEvent.change(screen.getByLabelText("N.º do Passaporte"), {
			target: { value: "p482 1937" },
		});
		fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

		await waitFor(() => expect(onSaved).toHaveBeenCalled());
		expect(updatePortalAthlete).toHaveBeenCalledWith(
			"a1",
			expect.objectContaining({ idDocumentType: "PASSPORT", cc: "P4821937" }),
		);
	});
});
