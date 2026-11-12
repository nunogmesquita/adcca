import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ClearanceForm } from "./ClearanceForm";

afterEach(cleanup);

const file = new File(["x"], "alta.pdf", { type: "application/pdf" });

describe("ClearanceForm", () => {
	it("needs a name and the file", async () => {
		const onSave = vi.fn();
		render(<ClearanceForm onSave={onSave} />);
		fireEvent.click(screen.getByRole("button", { name: "Guardar alta" }));
		expect(await screen.findByText(/o ficheiro/)).toBeInTheDocument();
		expect(onSave).not.toHaveBeenCalled();
	});

	it("hands over who cleared the player, and the file", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(<ClearanceForm onSave={onSave} />);
		fireEvent.change(screen.getByLabelText("Quem deu a alta"), {
			target: { value: " Dra. Reis " },
		});
		fireEvent.change(screen.getByLabelText("Ficheiro da alta"), { target: { files: [file] } });
		fireEvent.click(screen.getByRole("button", { name: "Guardar alta" }));
		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith(
				expect.objectContaining({ name: "Dra. Reis", role: "DOCTOR", file }),
			),
		);
	});

	it("shows why it could not be saved", async () => {
		const onSave = vi.fn().mockRejectedValue(new Error("Ficheiro demasiado grande"));
		render(<ClearanceForm onSave={onSave} />);
		fireEvent.change(screen.getByLabelText("Quem deu a alta"), { target: { value: "Dra. Reis" } });
		fireEvent.change(screen.getByLabelText("Ficheiro da alta"), { target: { files: [file] } });
		fireEvent.click(screen.getByRole("button", { name: "Guardar alta" }));
		expect(await screen.findByText("Ficheiro demasiado grande")).toBeInTheDocument();
	});

	it("refuses a file that is not a document, saying why", () => {
		render(<ClearanceForm onSave={vi.fn()} />);
		fireEvent.change(screen.getByLabelText("Ficheiro da alta"), {
			target: { files: [new File(["x"], "a.zip", { type: "application/zip" })] },
		});
		expect(screen.getByRole("alert")).toHaveTextContent("Use JPG, PNG ou PDF.");
	});
});
