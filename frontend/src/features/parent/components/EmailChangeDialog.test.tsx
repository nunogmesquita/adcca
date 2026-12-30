import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { requestEmailChange } from "@/api/parentPortal";
import { EmailChangeDialog } from "./EmailChangeDialog";

vi.mock("@/api/parentPortal", () => ({ requestEmailChange: vi.fn() }));

beforeEach(() => vi.clearAllMocks());

async function ask() {
	const onSent = vi.fn();
	render(<EmailChangeDialog onClose={vi.fn()} onSent={onSent} />);
	expect(screen.getByRole("button", { name: "Enviar pedido" })).toBeDisabled();
	await userEvent.type(screen.getByLabelText("Novo email"), " novo@exemplo.pt ");
	await userEvent.click(screen.getByRole("button", { name: "Enviar pedido" }));
	return onSent;
}

describe("EmailChangeDialog", () => {
	it("asks the club for the new email", async () => {
		const onSent = await ask();
		expect(requestEmailChange).toHaveBeenCalledWith("novo@exemplo.pt", "");
		expect(onSent).toHaveBeenCalled();
	});

	it("says why the request was not sent", async () => {
		vi.mocked(requestEmailChange).mockRejectedValue(new Error("Já tem um pedido por tratar."));
		const onSent = await ask();
		expect(await screen.findByRole("alert")).toHaveTextContent("Já tem um pedido por tratar.");
		expect(onSent).not.toHaveBeenCalled();
	});
});
