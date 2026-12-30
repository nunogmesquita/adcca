import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CreateAthleteForm } from "./CreateAthleteForm";

vi.mock("@/api/coaches", () => ({
	fetchCoaches: vi.fn(async () => [
		{ id: "c1", name: "Rui Sá", fullName: "Rui Costa Sá", email: null, active: true },
	]),
}));

const api = vi.hoisted(() => ({ createAthlete: vi.fn(), searchAthletesAdmin: vi.fn() }));
const upload = vi.hoisted(() => ({ uploadStagedDocuments: vi.fn() }));
vi.mock("@/api/athletes", () => api);
vi.mock("@/features/admin/shared/uploadStagedDocuments", () => upload);

const cc = new File(["x"], "cc.pdf", { type: "application/pdf" });
const ATHLETE_CC = "Documento de identificação do atleta";
const PARENT_CC = "Documento de identificação do encarregado de educação";

beforeEach(() => {
	api.createAthlete.mockReset().mockResolvedValue({ id: "a1", parent: { id: "p1" } });
	upload.uploadStagedDocuments.mockReset().mockResolvedValue([]);
});

afterEach(() => {
	cleanup();
});

/** Fills in what the form requires, then sends it. */
async function submit() {
	const [athlete, guardian] = ["Atleta", "Encarregado de educação"].map((title) =>
		within(screen.getByRole("heading", { name: title }).parentElement as HTMLElement),
	) as [ReturnType<typeof within>, ReturnType<typeof within>];
	const fill = (field: HTMLElement, value: string) =>
		fireEvent.change(field, { target: { value } });
	fill(athlete.getByLabelText(/^Nome/), "Ana Costa");
	fill(athlete.getByLabelText(/^Data de nascimento/), "2016-03-04");
	fill(athlete.getByLabelText(/^Género/), "F");
	fill(guardian.getByLabelText(/^Nome/), "Rui Costa");
	fill(guardian.getByLabelText(/^Email/), "rui@example.pt");
	return userEvent.click(screen.getByRole("button", { name: "Criar atleta" }));
}

describe("CreateAthleteForm", () => {
	it.each([false, true])("saves the educator checkbox as ticked: %s", async (ticked) => {
		render(<CreateAthleteForm onSave={vi.fn()} onCancel={vi.fn()} />);
		if (ticked) await userEvent.click(screen.getByLabelText("Filho/a de educador(a) do Colégio"));

		await submit();

		await waitFor(() =>
			expect(api.createAthlete).toHaveBeenCalledWith(
				expect.objectContaining({ isEducatorChild: ticked }),
			),
		);
	});

	it.each([
		[false, undefined],
		[true, true],
	])("sends the image consent only when ticked: %s", async (ticked, sent) => {
		render(<CreateAthleteForm onSave={vi.fn()} onCancel={vi.fn()} />);
		if (ticked) await userEvent.click(screen.getByLabelText("Autorização de imagem"));

		await submit();

		await waitFor(() => expect(api.createAthlete).toHaveBeenCalled());
		expect(api.createAthlete.mock.lastCall?.[0].imageConsent).toBe(sent);
	});

	it("shows the photo of a sibling picked from the search", async () => {
		api.searchAthletesAdmin.mockResolvedValue([
			{
				id: "s1",
				name: "Vicente Ramos",
				birthDate: "2020-07-19",
				photoUrl: "https://files.test/vicente.jpg",
			},
		]);
		render(<CreateAthleteForm onSave={vi.fn()} onCancel={vi.fn()} />);

		await userEvent.type(screen.getByPlaceholderText("Pesquisar por nome do atleta ou EE"), "vice");
		await userEvent.click(await screen.findByText("Vicente Ramos"));

		const chip = screen.getByText("Vicente Ramos").closest("div")?.parentElement as HTMLElement;
		expect(chip.querySelector("img")).toHaveAttribute("src", "https://files.test/vicente.jpg");
	});

	it("uploads each CC to the record it belongs to", async () => {
		const onSave = vi.fn();
		render(<CreateAthleteForm onSave={onSave} onCancel={vi.fn()} />);
		await userEvent.upload(screen.getByLabelText(ATHLETE_CC), cc);
		await userEvent.upload(screen.getByLabelText(PARENT_CC), cc);

		await submit();

		await waitFor(() => expect(onSave).toHaveBeenCalledWith("a1"));
		expect(upload.uploadStagedDocuments).toHaveBeenCalledWith("ATHLETE", "a1", {
			CITIZEN_CARD: cc,
		});
		expect(upload.uploadStagedDocuments).toHaveBeenCalledWith("PARENT", "p1", {
			CITIZEN_CARD: cc,
		});
	});

	it("links the athlete to the coach chosen as their parent", async () => {
		render(<CreateAthleteForm onSave={vi.fn()} onCancel={vi.fn()} />);
		await userEvent.type(screen.getByPlaceholderText("Pesquisar por nome do treinador"), "costa");
		await userEvent.click(await screen.findByText("Rui Sá"));

		await submit();

		await waitFor(() => expect(api.createAthlete).toHaveBeenCalledTimes(1));
		expect(api.createAthlete.mock.calls[0]![0].coachId).toBe("c1");
	});

	it("sends no coach when none was chosen", async () => {
		render(<CreateAthleteForm onSave={vi.fn()} onCancel={vi.fn()} />);

		await submit();

		await waitFor(() => expect(api.createAthlete).toHaveBeenCalledTimes(1));
		expect(api.createAthlete.mock.calls[0]![0].coachId).toBeUndefined();
	});

	it("uploads nothing when no file was chosen", async () => {
		const onSave = vi.fn();
		render(<CreateAthleteForm onSave={onSave} onCancel={vi.fn()} />);

		await submit();

		await waitFor(() => expect(onSave).toHaveBeenCalledWith("a1"));
		expect(upload.uploadStagedDocuments).not.toHaveBeenCalled();
	});

	it("offers no guardian CC when linking an existing guardian, and forgets a chosen one", async () => {
		render(<CreateAthleteForm onSave={vi.fn()} onCancel={vi.fn()} />);
		await userEvent.upload(screen.getByLabelText(PARENT_CC), cc);

		await userEvent.click(screen.getByRole("radio", { name: "Associar existente" }));
		expect(screen.queryByLabelText(PARENT_CC)).toBeNull();

		await userEvent.click(screen.getByRole("radio", { name: "Novo EE" }));
		expect(screen.queryByText("cc.pdf")).toBeNull();
	});

	it("keeps the athlete when a CC fails, names it and opens them instead of creating another", async () => {
		upload.uploadStagedDocuments.mockResolvedValue(["CITIZEN_CARD"]);
		const onSave = vi.fn();
		render(<CreateAthleteForm onSave={onSave} onCancel={vi.fn()} />);
		await userEvent.upload(screen.getByLabelText(ATHLETE_CC), cc);

		await submit();

		expect(
			await screen.findByText(/não foi possível enviar: Documento de identificação do atleta/),
		).toBeInTheDocument();
		expect(onSave).not.toHaveBeenCalled();

		await userEvent.click(screen.getByRole("button", { name: "Abrir registo" }));

		expect(onSave).toHaveBeenCalledWith("a1");
		expect(api.createAthlete).toHaveBeenCalledTimes(1);
	});
});
