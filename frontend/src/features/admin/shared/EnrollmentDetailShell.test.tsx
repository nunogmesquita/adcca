import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EnrollmentDetailShell } from "./EnrollmentDetailShell";

const booking = {
	childName: "Rita Silva",
	editionName: "Verão 2027",
	status: "INVOICED",
	waitlisted: false,
	observations: "Sem glúten",
};
type Booking = typeof booking;

const api = {
	fetchFn: vi.fn<(id: string) => Promise<Booking>>(),
	updateFn: vi.fn<(id: string, request: { observations?: string }) => Promise<Booking>>(),
	cancelFn: vi.fn<(id: string) => Promise<Booking>>(),
	deleteFn: vi.fn<(id: string) => Promise<void>>(),
	cancelPreview: vi.fn<(id: string) => Promise<string>>(),
};
const config = {
	...api,
	toRequest: (b: Booking) => ({ observations: b.observations }),
	backPath: "/lista",
	backLabel: "Voltar",
	cancelButtonLabel: "Cancelar inscrição",
	cancelDialogTitle: "Cancelar a inscrição?",
	cancelDialogMessage: "O lugar fica livre.",
	cancelDialogConfirm: "Sim, cancelar",
	deleteDialogTitle: "Eliminar a inscrição?",
	deleteDialogMessage: "Não pode ser desfeito.",
	deleteDialogConfirm: "Sim, eliminar",
	observationsTitle: "Observações",
};

beforeEach(() => {
	vi.resetAllMocks();
	api.fetchFn.mockResolvedValue(booking);
	api.cancelPreview.mockResolvedValue("Devolver 20 €");
});
afterEach(cleanup);

function show() {
	render(
		<MemoryRouter initialEntries={["/inscricao/b1"]}>
			<Routes>
				<Route
					path="/inscricao/:id"
					element={
						<EnrollmentDetailShell config={config}>
							{({ enrollment }) => <p>Secções de {enrollment.childName}</p>}
						</EnrollmentDetailShell>
					}
				/>
				<Route path="/lista" element={<p>Lista</p>} />
			</Routes>
		</MemoryRouter>,
	);
}

async function ask(button: string, confirm: string) {
	await userEvent.click(await screen.findByRole("button", { name: button }));
	const dialog = await screen.findByRole("dialog");
	return { dialog, confirm: () => userEvent.click(within(dialog).getByText(confirm)) };
}

describe("EnrollmentDetailShell", () => {
	it("shows the booking, and offers to try again when it can't be loaded", async () => {
		api.fetchFn.mockRejectedValueOnce(new Error("HTTP 500"));
		show();

		await userEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }));

		expect(await screen.findByText("Secções de Rita Silva")).toBeInTheDocument();
		expect(screen.getByText("Sem glúten")).toBeInTheDocument();
		expect(api.fetchFn).toHaveBeenCalledWith("b1");
	});

	it("cancels after showing what that does, and then has nothing left to cancel", async () => {
		api.cancelFn.mockResolvedValue({ ...booking, status: "CANCELLED" });
		show();

		const question = await ask("Cancelar inscrição", "Sim, cancelar");
		expect(await within(question.dialog).findByText("Devolver 20 €")).toBeInTheDocument();
		await question.confirm();

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(api.cancelFn).toHaveBeenCalledWith("b1");
		expect(screen.queryByRole("button", { name: "Cancelar inscrição" })).toBeNull();
	});

	it("offers to work out again what cancelling does, when that fails", async () => {
		api.cancelPreview.mockRejectedValueOnce(new Error("HTTP 500"));
		show();

		const { dialog } = await ask("Cancelar inscrição", "Sim, cancelar");
		await userEvent.click(await within(dialog).findByRole("button", { name: "Tentar de novo" }));

		expect(await within(dialog).findByText("Devolver 20 €")).toBeInTheDocument();
	});

	it("says why it could not be cancelled, on the page", async () => {
		api.cancelFn.mockRejectedValue(new Error("A edição já começou"));
		show();

		await (await ask("Cancelar inscrição", "Sim, cancelar")).confirm();

		expect(await screen.findByRole("alert")).toHaveTextContent("A edição já começou");
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it("deletes after asking, once, and goes back to the list", async () => {
		let deleted = () => {};
		api.deleteFn.mockReturnValue(
			new Promise((resolve) => {
				deleted = resolve;
			}),
		);
		show();

		const question = await ask("Eliminar", "Sim, eliminar");
		await question.confirm();
		expect(within(question.dialog).getByRole("button", { name: "Cancelar" })).toBeDisabled();
		deleted();

		expect(await screen.findByText("Lista")).toBeInTheDocument();
		expect(api.deleteFn).toHaveBeenCalledExactlyOnceWith("b1");
	});

	it("keeps the page when it could not be deleted", async () => {
		api.deleteFn.mockRejectedValue(new Error("Tem um pagamento"));
		show();

		await (await ask("Eliminar", "Sim, eliminar")).confirm();

		expect(await screen.findByRole("alert")).toHaveTextContent("Tem um pagamento");
		expect(screen.getByText("Secções de Rita Silva")).toBeInTheDocument();
	});
});
