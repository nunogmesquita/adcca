import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RecruitmentForm } from "./RecruitmentForm";

const sendContactMessage = vi.hoisted(() => vi.fn());
vi.mock("@/api/contact", () => ({ sendContactMessage }));

beforeEach(() => {
	sendContactMessage.mockReset();
});
afterEach(cleanup);

async function fillIn(user: ReturnType<typeof userEvent.setup>) {
	await user.click(screen.getByRole("radio", { name: "Treinador" }));
	await user.type(screen.getByLabelText("Nome"), "  Ana Silva ");
	await user.type(screen.getByLabelText("Telemóvel"), "912345678");
	await user.type(screen.getByLabelText("Fale-nos de si"), "Treino voleibol há 3 anos.");
	await user.click(screen.getByRole("checkbox"));
}

describe("RecruitmentForm", () => {
	it("says what is missing instead of sending an incomplete application", async () => {
		const user = userEvent.setup();
		render(<RecruitmentForm />);

		await user.click(screen.getByRole("button", { name: "Enviar candidatura" }));

		expect(sendContactMessage).not.toHaveBeenCalled();
		expect(screen.getByText("Escolha uma opção.")).toBeInTheDocument();
		expect(screen.getAllByText("Preencha este campo.")).toHaveLength(2);
		expect(screen.getByText("Tem de aceitar esta declaração para continuar.")).toBeInTheDocument();
	});

	it("rejects a mistyped email", async () => {
		const user = userEvent.setup();
		render(<RecruitmentForm />);

		await fillIn(user);
		await user.type(screen.getByLabelText("Email"), "ana@");
		await user.click(screen.getByRole("button", { name: "Enviar candidatura" }));

		expect(sendContactMessage).not.toHaveBeenCalled();
		expect(screen.getByLabelText("Email")).toHaveAccessibleDescription(
			"Escreva um email válido, por exemplo nome@exemplo.pt.",
		);
	});

	it("sends the application with the role in the subject and confirms it", async () => {
		sendContactMessage.mockResolvedValue(undefined);
		const user = userEvent.setup();
		render(<RecruitmentForm />);

		await fillIn(user);
		await user.click(screen.getByRole("button", { name: "Enviar candidatura" }));

		expect(sendContactMessage).toHaveBeenCalledWith({
			name: "Ana Silva",
			email: null,
			phone: "912345678",
			message: "Treino voleibol há 3 anos.",
			subject: "Candidatura: Treinador",
		});
		expect(await screen.findByRole("status")).toHaveTextContent("Candidatura enviada.");
	});

	it("keeps the form and explains what to do when sending fails", async () => {
		sendContactMessage.mockRejectedValue(new Error("429"));
		const user = userEvent.setup();
		render(<RecruitmentForm />);

		await fillIn(user);
		await user.click(screen.getByRole("button", { name: "Enviar candidatura" }));

		expect(await screen.findByRole("alert")).toHaveTextContent("Tente de novo");
		expect(screen.getByLabelText("Nome")).toHaveValue("  Ana Silva ");
	});
});
