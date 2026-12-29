import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BlockDialog } from "./BlockDialog";

vi.mock("../referencial/useReferencial", () => ({
	useReferencial: () => ({
		principles: [
			{ code: "P1", name: "Progressão" },
			{ code: "P2", name: "Contenção" },
			{ code: "P3", name: "Mobilidade" },
		],
	}),
}));

afterEach(cleanup);

describe("BlockDialog", () => {
	it("saves a block with at most two princípios", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		const onClose = vi.fn();
		render(<BlockDialog block={null} onSave={onSave} onClose={onClose} />);
		await userEvent.type(screen.getByLabelText(/Nome do bloco/), "Contenção");
		await userEvent.type(screen.getByLabelText(/^Início/), "2026-09-07");
		await userEvent.type(screen.getByLabelText(/^Fim/), "2026-10-04");
		for (const name of ["Progressão", "Contenção", "Mobilidade"]) {
			await userEvent.click(screen.getByRole("button", { name }));
		}
		await userEvent.click(screen.getByRole("button", { name: "Guardar bloco" }));
		await waitFor(() => expect(onClose).toHaveBeenCalled());
		expect(onSave.mock.calls[0]?.[0]).toMatchObject({
			name: "Contenção",
			startsOn: "2026-09-07",
			principles: ["P2", "P3"],
		});
	});

	it("keeps the dialog open and says why when saving fails", async () => {
		const onClose = vi.fn();
		render(
			<BlockDialog
				block={{
					id: "b1",
					name: "Contenção",
					startsOn: "2026-09-07",
					endsOn: "2026-10-04",
					principles: [],
					objectives: [],
				}}
				onSave={vi.fn().mockRejectedValue(new Error("Este bloco sobrepõe-se a outro."))}
				onClose={onClose}
			/>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Guardar bloco" }));
		expect(await screen.findByText("Este bloco sobrepõe-se a outro.")).toBeTruthy();
		expect(onClose).not.toHaveBeenCalled();
	});
});
