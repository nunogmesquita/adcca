import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { addParentCredit, fetchParentBalance } from "@/api/credits";
import { ParentCreditSection } from "./ParentCreditSection";

vi.mock("@/api/credits", () => ({ fetchParentBalance: vi.fn(), addParentCredit: vi.fn() }));

beforeEach(() => {
	vi.clearAllMocks();
	vi.mocked(fetchParentBalance).mockResolvedValue({
		parentId: "p1",
		availableBalance: 0,
		credits: [],
	});
});

async function fillIn() {
	render(<ParentCreditSection parentId="p1" />);
	await userEvent.click(await screen.findByRole("button", { name: "Adicionar crédito" }));
	await userEvent.type(screen.getByLabelText(/^Valor/), "12.5");
	await userEvent.type(screen.getByLabelText(/^Motivo/), "Troca de kit");
	await userEvent.click(screen.getByRole("button", { name: "Adicionar" }));
}

describe("ParentCreditSection", () => {
	it("adds a credit and shows the balance again", async () => {
		await fillIn();
		expect(addParentCredit).toHaveBeenCalledWith("p1", 12.5, "Troca de kit");
		expect(fetchParentBalance).toHaveBeenCalledTimes(2);
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});

	it("says why a credit was not added", async () => {
		vi.mocked(addParentCredit).mockRejectedValue(new Error("O encarregado está arquivado."));
		await fillIn();
		expect(await screen.findByRole("alert")).toHaveTextContent("O encarregado está arquivado.");
	});
});
