import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { todayIso } from "@/utils/dateUtils";
import { FileUploadDialog } from "./FileUploadDialog";

vi.mock("@/hooks/useActiveSeason", () => ({
	useActiveSeason: () => ({ season: "2026/2027", endDate: "2027-07-31", loading: false }),
}));

afterEach(cleanup);

const pdf = new File(["x"], "cc.pdf", { type: "application/pdf" });
const nextYear = `${Number(todayIso().slice(0, 4)) + 1}-12-31`;

function show(overrides: Partial<Parameters<typeof FileUploadDialog>[0]> = {}) {
	const props = {
		title: "Cartão de Cidadão",
		kind: "document" as const,
		onSend: vi.fn().mockResolvedValue(undefined),
		onSent: vi.fn(),
		onClose: vi.fn(),
		...overrides,
	};
	render(<FileUploadDialog {...props} />);
	return props;
}

describe("FileUploadDialog", () => {
	it("sends the picked file", async () => {
		const { onSend, onSent } = show();
		const send = screen.getByRole("button", { name: "Enviar" });
		expect(send).toBeDisabled();

		await userEvent.upload(screen.getByLabelText("Ficheiro"), pdf);
		await userEvent.click(send);

		await waitFor(() => expect(onSent).toHaveBeenCalled());
		expect(onSend).toHaveBeenCalledWith(pdf, undefined);
	});

	it("sends a card without its expiry date", async () => {
		const { onSend } = show({ cardValidity: "optional" });
		await userEvent.upload(screen.getByLabelText("Ficheiro"), pdf);
		await userEvent.click(screen.getByRole("button", { name: "Enviar" }));

		await waitFor(() => expect(onSend).toHaveBeenCalledWith(pdf, undefined));
	});

	it("takes a card's expiry date if given, not in the past, and sends it with the file", async () => {
		const { onSend } = show({ cardValidity: "optional" });
		await userEvent.upload(screen.getByLabelText("Ficheiro"), pdf);
		const send = screen.getByRole("button", { name: "Enviar" });
		expect(send).toBeEnabled();

		await userEvent.type(screen.getByLabelText(/Válido até/), "2020-01-31");
		expect(send).toBeDisabled();
		expect(screen.getByText(/já expirou/)).toBeInTheDocument();

		await userEvent.clear(screen.getByLabelText(/Válido até/));
		await userEvent.type(screen.getByLabelText(/Válido até/), nextYear);
		await userEvent.click(send);

		await waitFor(() => expect(onSend).toHaveBeenCalledWith(pdf, nextYear));
	});

	it("waits for the expiry date when it is required", async () => {
		const { onSend } = show({ cardValidity: "required" });
		await userEvent.upload(screen.getByLabelText("Ficheiro"), pdf);
		const send = screen.getByRole("button", { name: "Enviar" });
		expect(send).toBeDisabled();

		await userEvent.type(screen.getByLabelText(/Válido até/), nextYear);
		await userEvent.click(send);

		await waitFor(() => expect(onSend).toHaveBeenCalledWith(pdf, nextYear));
	});

	it("keeps what went wrong on screen and stays open", async () => {
		const { onSent } = show({ onSend: vi.fn().mockRejectedValue(new Error("Sem ligação")) });
		await userEvent.upload(screen.getByLabelText("Ficheiro"), pdf);
		await userEvent.click(screen.getByRole("button", { name: "Enviar" }));

		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
		expect(onSent).not.toHaveBeenCalled();
		expect(screen.getByRole("button", { name: "Enviar" })).toBeEnabled();
	});

	it("sends nothing when cancelled", async () => {
		const { onSend, onClose } = show();
		await userEvent.upload(screen.getByLabelText("Ficheiro"), pdf);
		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));

		expect(onClose).toHaveBeenCalled();
		expect(onSend).not.toHaveBeenCalled();
	});
});
