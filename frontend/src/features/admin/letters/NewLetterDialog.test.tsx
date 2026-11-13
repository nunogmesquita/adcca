import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createLetter } from "@/api/letters";
import { NewLetterDialog } from "./NewLetterDialog";
import { letter, letterTemplate } from "./testData";

vi.mock("@/api/letters", () => ({ createLetter: vi.fn(async () => letter()) }));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("NewLetterDialog", () => {
	it("offers a blank start and each template with its blanks", () => {
		render(
			<NewLetterDialog open templates={[letterTemplate()]} onClose={vi.fn()} onCreated={vi.fn()} />,
		);

		expect(screen.getByLabelText(/Em branco/)).toBeChecked();
		expect(screen.getByText("Campos: Modalidade, Data do evento")).toBeInTheDocument();
	});

	it("creates a blank draft", async () => {
		const onCreated = vi.fn();
		render(
			<NewLetterDialog
				open
				templates={[letterTemplate()]}
				onClose={vi.fn()}
				onCreated={onCreated}
			/>,
		);

		await userEvent.click(screen.getByRole("button", { name: "Continuar" }));

		await waitFor(() => expect(onCreated).toHaveBeenCalled());
		expect(createLetter).toHaveBeenCalledWith(null);
	});

	it("creates a draft from the chosen template", async () => {
		render(
			<NewLetterDialog open templates={[letterTemplate()]} onClose={vi.fn()} onCreated={vi.fn()} />,
		);

		await userEvent.click(screen.getByLabelText(/Pedido de instalações/));
		await userEvent.click(screen.getByRole("button", { name: "Continuar" }));

		await waitFor(() => expect(createLetter).toHaveBeenCalledWith("template-1"));
	});
});
