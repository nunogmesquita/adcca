import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CreateCoachForm } from "./CreateCoachForm";

const api = vi.hoisted(() => ({ createCoach: vi.fn(), fetchSports: vi.fn() }));
const upload = vi.hoisted(() => ({ uploadStagedDocuments: vi.fn() }));

vi.mock("@/api/activities", () => api);
vi.mock("@/api/coaches", () => api);
vi.mock("@/features/admin/shared/uploadStagedDocuments", () => upload);

function show() {
	const onCreated = vi.fn();
	const onOpenCoach = vi.fn();
	render(<CreateCoachForm onCreated={onCreated} onOpenCoach={onOpenCoach} onCancel={() => {}} />);
	return { onCreated, onOpenCoach };
}

beforeEach(() => {
	api.createCoach.mockReset().mockResolvedValue({ id: "new-id" });
	api.fetchSports.mockReset().mockResolvedValue(["Voleibol", "Futsal", "Prolongamento"]);
	upload.uploadStagedDocuments.mockReset().mockResolvedValue([]);
});

afterEach(() => {
	cleanup();
});

describe("CreateCoachForm", () => {
	it("offers the server's sports, sorted, and sends the chosen one by its name", async () => {
		show();

		const chips = await screen.findAllByRole("button", { pressed: false });
		expect(chips.map((c) => c.textContent)).toEqual(["Futsal", "Prolongamento", "Voleibol"]);
		await userEvent.type(screen.getByLabelText(/Nome completo/), "Rita Costa");
		await userEvent.selectOptions(screen.getByLabelText(/Género/), "M");
		await userEvent.click(screen.getByRole("button", { name: "Prolongamento" }));
		await userEvent.click(screen.getByRole("button", { name: "Criar treinador" }));

		expect(api.createCoach).toHaveBeenCalledWith(
			expect.objectContaining({ sports: ["Prolongamento"] }),
		);
	});

	it("creates a coach from the full name, with NIF and CC, which the form used to drop", async () => {
		const { onCreated } = show();

		await userEvent.type(screen.getByLabelText(/Nome completo/), "Rita Costa");
		await userEvent.selectOptions(screen.getByLabelText(/Género/), "M");
		await userEvent.type(screen.getByLabelText("Email"), "rita@adcca.pt");
		await userEvent.type(screen.getByLabelText("NIF"), "123456789");
		await userEvent.type(screen.getByLabelText("CC"), "123456789ZZ4");
		await userEvent.click(screen.getByRole("button", { name: "Criar treinador" }));

		expect(api.createCoach).toHaveBeenCalledWith(
			expect.objectContaining({
				fullName: "Rita Costa",
				kind: "COACH",
				email: "rita@adcca.pt",
				nif: "123456789",
				cc: "123456789ZZ4",
			}),
		);
		expect(onCreated).toHaveBeenCalled();
	});

	it("creates staff with their roles, and needs at least one", async () => {
		show();

		await userEvent.type(screen.getByLabelText(/Nome completo/), "Bruno");
		await userEvent.selectOptions(screen.getByLabelText(/Género/), "M");
		await userEvent.click(screen.getByLabelText("Staff (sem acesso à plataforma)"));
		expect(screen.queryByLabelText("Treinador principal")).toBeNull();
		await userEvent.click(screen.getByRole("button", { name: "Criar treinador" }));
		expect(api.createCoach).not.toHaveBeenCalled();

		await userEvent.click(screen.getByLabelText("Delegado"));
		await userEvent.click(screen.getByLabelText("Enfermeiro"));
		await userEvent.click(screen.getByRole("button", { name: "Criar treinador" }));

		expect(api.createCoach).toHaveBeenCalledWith(
			expect.objectContaining({
				fullName: "Bruno",
				kind: "STAFF",
				staffRoles: [
					{ function: "DELEGADO", label: null },
					{ function: "ENFERMEIRO", label: null },
				],
			}),
		);
	});

	it("does not send roles for a coach", async () => {
		show();
		await userEvent.type(screen.getByLabelText(/Nome completo/), "Rita Costa");
		await userEvent.selectOptions(screen.getByLabelText(/Género/), "M");
		await userEvent.click(screen.getByRole("button", { name: "Criar treinador" }));

		expect(api.createCoach.mock.calls[0][0].staffRoles).toBeUndefined();
	});

	it("sends the IBAN without spaces, and does not send a malformed one", async () => {
		show();
		await userEvent.type(screen.getByLabelText(/Nome completo/), "Rita Costa");
		await userEvent.selectOptions(screen.getByLabelText(/Género/), "M");
		await userEvent.type(screen.getByLabelText("IBAN"), "PT50 0002 0123 1234 5678 9015 5");
		await userEvent.click(screen.getByRole("button", { name: "Criar treinador" }));

		expect(api.createCoach).not.toHaveBeenCalled();

		await userEvent.clear(screen.getByLabelText("IBAN"));
		await userEvent.type(screen.getByLabelText("IBAN"), "pt50 0002 0123 1234 5678 9015 4");
		await userEvent.click(screen.getByRole("button", { name: "Criar treinador" }));

		expect(api.createCoach).toHaveBeenCalledWith(
			expect.objectContaining({ iban: "PT50000201231234567890154" }),
		);
	});

	it("offers the licence only once Futsal is chosen, and forgets it when Futsal is dropped", async () => {
		show();
		expect(screen.queryByLabelText("N.º da cédula")).toBeNull();
		expect(screen.queryByLabelText("Licença UEFA")).toBeNull();

		await userEvent.click(await screen.findByRole("button", { name: "Futsal" }));
		await userEvent.type(screen.getByLabelText("N.º da cédula"), "TPTD-9");
		await userEvent.click(await screen.findByRole("button", { name: "Futsal" }));

		expect(screen.queryByLabelText("N.º da cédula")).toBeNull();
		await userEvent.type(screen.getByLabelText(/Nome completo/), "Rita Costa");
		await userEvent.selectOptions(screen.getByLabelText(/Género/), "M");
		await userEvent.click(screen.getByRole("button", { name: "Criar treinador" }));
		expect(api.createCoach.mock.calls[0][0].tptdNumber).toBeUndefined();
	});

	it("hides and forgets the licence for staff, even with Futsal chosen", async () => {
		show();
		await userEvent.click(await screen.findByRole("button", { name: "Futsal" }));
		await userEvent.type(screen.getByLabelText("N.º da cédula"), "TPTD-9");

		await userEvent.click(screen.getByLabelText("Staff (sem acesso à plataforma)"));
		expect(screen.queryByLabelText("N.º da cédula")).toBeNull();

		await userEvent.type(screen.getByLabelText(/Nome completo/), "Bruno");
		await userEvent.selectOptions(screen.getByLabelText(/Género/), "M");
		await userEvent.click(screen.getByLabelText("Delegado"));
		await userEvent.click(screen.getByRole("button", { name: "Criar treinador" }));
		expect(api.createCoach.mock.calls[0][0].tptdNumber).toBeUndefined();
	});

	it("sends the licence when it is filled in, and nothing when it is not", async () => {
		show();
		await userEvent.click(await screen.findByRole("button", { name: "Futsal" }));

		await userEvent.type(screen.getByLabelText(/Nome completo/), "Rita");
		await userEvent.selectOptions(screen.getByLabelText(/Género/), "M");
		await userEvent.type(screen.getByLabelText("N.º da cédula"), "TPTD-9");
		// The gender select comes first; the licence grades are the last two.
		const [tptdGrade, uefaGrade] = screen.getAllByRole("combobox").slice(-2);
		await userEvent.selectOptions(tptdGrade as HTMLElement, "GRAU_II");
		await userEvent.selectOptions(uefaGrade as HTMLElement, "B");
		await userEvent.click(screen.getByRole("button", { name: "Criar treinador" }));

		const sent = api.createCoach.mock.calls[0][0];
		expect(sent).toMatchObject({ tptdNumber: "TPTD-9", tptdGrade: "GRAU_II", uefaGrade: "B" });
	});

	it("shows why creating failed and does not leave the page", async () => {
		api.createCoach.mockRejectedValue(new Error("Já existe um treinador com este email"));
		const { onCreated } = show();

		await userEvent.type(screen.getByLabelText(/Nome completo/), "Rita");
		await userEvent.selectOptions(screen.getByLabelText(/Género/), "M");
		await userEvent.click(screen.getByRole("button", { name: "Criar treinador" }));

		expect(await screen.findByText("Já existe um treinador com este email")).toBeInTheDocument();
		expect(onCreated).not.toHaveBeenCalled();
	});

	it("uploads the chosen documents for the new coach before leaving the page", async () => {
		const { onCreated } = show();
		const photo = new File(["x"], "foto.png", { type: "image/png" });

		await userEvent.type(screen.getByLabelText(/Nome completo/), "Rita");
		await userEvent.selectOptions(screen.getByLabelText(/Género/), "M");
		await userEvent.upload(screen.getByLabelText("Fotografia"), photo);
		await userEvent.click(screen.getByRole("button", { name: "Criar treinador" }));

		await waitFor(() => expect(onCreated).toHaveBeenCalled());
		expect(upload.uploadStagedDocuments).toHaveBeenCalledWith("COACH", "new-id", { PHOTO: photo });
	});

	it("does not call the upload when no document was chosen", async () => {
		const { onCreated } = show();

		await userEvent.type(screen.getByLabelText(/Nome completo/), "Rita");
		await userEvent.selectOptions(screen.getByLabelText(/Género/), "M");
		await userEvent.click(screen.getByRole("button", { name: "Criar treinador" }));

		await waitFor(() => expect(onCreated).toHaveBeenCalled());
		expect(upload.uploadStagedDocuments).not.toHaveBeenCalled();
	});

	it("says which documents failed, keeps the coach and opens it instead of creating another", async () => {
		upload.uploadStagedDocuments.mockResolvedValue(["PHOTO"]);
		const { onCreated, onOpenCoach } = show();

		await userEvent.type(screen.getByLabelText(/Nome completo/), "Rita");
		await userEvent.selectOptions(screen.getByLabelText(/Género/), "M");
		await userEvent.upload(
			screen.getByLabelText("Fotografia"),
			new File(["x"], "foto.png", { type: "image/png" }),
		);
		await userEvent.click(screen.getByRole("button", { name: "Criar treinador" }));

		expect(await screen.findByRole("status")).toHaveTextContent(
			"O treinador foi criado, mas não foi possível enviar: Fotografia",
		);
		expect(onCreated).not.toHaveBeenCalled();
		expect(onOpenCoach).not.toHaveBeenCalled();

		await userEvent.click(screen.getByRole("button", { name: "Abrir treinador" }));

		expect(onOpenCoach).toHaveBeenCalledWith("new-id");
		expect(api.createCoach).toHaveBeenCalledTimes(1);
	});
});
