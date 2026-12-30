import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DeletionImpact } from "@/api/activities";
import { HistoryDeleteDialog } from "./HistoryDeleteDialog";

afterEach(cleanup);

const none: DeletionImpact = {
	confirmationName: "Xadrez",
	hasHistory: false,
	enrollments: 0,
	teams: 0,
	events: 0,
	attendance: 0,
	invoiceLines: 0,
};

function show(loadImpact: () => Promise<DeletionImpact>, onDelete = vi.fn()) {
	render(
		<HistoryDeleteDialog
			title="Eliminar modalidade"
			label="Xadrez"
			loadImpact={loadImpact}
			onDelete={onDelete}
			onCancel={vi.fn()}
		/>,
	);
	return onDelete;
}

describe("HistoryDeleteDialog", () => {
	it("asks once for something with nothing attached", async () => {
		const onDelete = show(async () => none);

		expect(await screen.findByText(/Não tem inscrições, equipas nem faturas/)).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));

		expect(onDelete).toHaveBeenCalledWith(null);
	});

	it("lists what goes with it and asks for the name typed when it has history", async () => {
		const onDelete = show(async () => ({ ...none, hasHistory: true, enrollments: 3 }));

		expect(await screen.findByText("3 inscrição(ões)")).toBeInTheDocument();
		await userEvent.type(screen.getByRole("textbox"), "Xadrez");
		await userEvent.click(screen.getByRole("button", { name: "Eliminar com o histórico" }));

		expect(onDelete).toHaveBeenCalledWith("Xadrez");
	});

	it("does not say it has no history, nor delete, while that is not known", async () => {
		const loadImpact = vi.fn().mockRejectedValueOnce(new Error("HTTP 500")).mockResolvedValue(none);
		show(loadImpact);

		const retry = await screen.findByRole("button", { name: "Tentar de novo" });
		expect(screen.queryByText(/Não tem inscrições/)).toBeNull();
		expect(screen.getByRole("button", { name: "Eliminar" })).toBeDisabled();
		await userEvent.click(retry);

		expect(await screen.findByText(/Não tem inscrições/)).toBeInTheDocument();
	});

	it("says why when it can't be deleted", async () => {
		show(async () => none, vi.fn().mockRejectedValue(new Error("Está em uso")));

		await screen.findByText(/Não tem inscrições/);
		await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));

		await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Está em uso"));
	});
});
