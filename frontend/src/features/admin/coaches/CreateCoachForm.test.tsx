import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CreateCoachForm } from "./CreateCoachForm";

const api = vi.hoisted(() => ({ createCoach: vi.fn() }));

vi.mock("@/api/admin.ts", () => api);

function show() {
	const onSave = vi.fn();
	render(<CreateCoachForm onSave={onSave} onCancel={() => {}} />);
	return onSave;
}

beforeEach(() => {
	api.createCoach.mockReset().mockResolvedValue({ id: "new-id" });
});

afterEach(() => {
	cleanup();
});

describe("CreateCoachForm", () => {
	it("creates a coach from the name parts, with NIF and CC, which the form used to drop", async () => {
		const onSave = show();

		await userEvent.type(screen.getByLabelText(/Nome próprio/), "Rita");
		await userEvent.type(screen.getByLabelText("Apelido"), "Costa");
		await userEvent.type(screen.getByLabelText("Email"), "rita@adcca.pt");
		await userEvent.type(screen.getByLabelText("NIF"), "123456789");
		await userEvent.type(screen.getByLabelText("CC"), "123456789ZZ4");
		await userEvent.click(screen.getByRole("button", { name: "Criar treinador" }));

		expect(api.createCoach).toHaveBeenCalledWith(
			expect.objectContaining({
				givenName: "Rita",
				familyName: "Costa",
				kind: "COACH",
				email: "rita@adcca.pt",
				nif: "123456789",
				cc: "123456789ZZ4",
			}),
		);
		expect(onSave).toHaveBeenCalledWith("new-id");
	});

	it("can create staff, who never get a login", async () => {
		show();

		await userEvent.type(screen.getByLabelText(/Nome próprio/), "Bruno");
		await userEvent.click(screen.getByLabelText("Staff (sem acesso à plataforma)"));
		await userEvent.click(screen.getByRole("button", { name: "Criar treinador" }));

		expect(api.createCoach).toHaveBeenCalledWith(
			expect.objectContaining({ givenName: "Bruno", kind: "STAFF" }),
		);
	});

	it("sends the licence when it is filled in, and nothing when it is not", async () => {
		show();

		await userEvent.type(screen.getByLabelText(/Nome próprio/), "Rita");
		await userEvent.type(screen.getByLabelText("N.º da cédula"), "TPTD-9");
		await userEvent.selectOptions(screen.getByRole("combobox"), "B");
		await userEvent.click(screen.getByRole("button", { name: "Criar treinador" }));

		const sent = api.createCoach.mock.calls[0][0];
		expect(sent).toMatchObject({ tptdNumber: "TPTD-9", uefaGrade: "B" });
		expect(sent.tptdValidUntil).toBeUndefined();
		expect(sent.uefaValidUntil).toBeUndefined();
	});

	it("shows why creating failed and does not leave the page", async () => {
		api.createCoach.mockRejectedValue(new Error("Já existe um treinador com este email"));
		const onSave = show();

		await userEvent.type(screen.getByLabelText(/Nome próprio/), "Rita");
		await userEvent.click(screen.getByRole("button", { name: "Criar treinador" }));

		expect(await screen.findByText("Já existe um treinador com este email")).toBeInTheDocument();
		expect(onSave).not.toHaveBeenCalled();
	});
});
