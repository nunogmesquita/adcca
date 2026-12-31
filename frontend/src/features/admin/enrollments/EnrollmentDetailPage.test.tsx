import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchAdminEnrollment } from "@/api/enrollments";
import { EnrollmentDetailPage } from "./EnrollmentDetailPage";
import { sentActivity, sentEnrollment } from "./sentEnrollment.test-utils";

vi.mock("@/api/enrollments", () => ({ fetchAdminEnrollment: vi.fn() }));

function renderPage(history = ["/admin/inscricoes/sub-1"]) {
	render(
		<MemoryRouter initialEntries={history}>
			<Routes>
				<Route path="/admin/inscricoes" element={<p>Lista de inscrições</p>} />
				<Route path="/admin/inscricoes/:id" element={<EnrollmentDetailPage />} />
				<Route path="/admin/atletas/:id" element={<p>Ficha do atleta</p>} />
			</Routes>
		</MemoryRouter>,
	);
}

const section = (title: string) =>
	within(screen.getByRole("heading", { name: title }).closest("section") as HTMLElement);

beforeEach(() => {
	vi.mocked(fetchAdminEnrollment).mockResolvedValue(
		sentEnrollment({
			athlete: { height: 131 },
			activities: [
				sentActivity(),
				sentActivity({
					sport: "Xadrez",
					level: "Iniciação",
					status: "WAITLISTED",
					monthlyFee: "20.00",
				}),
			],
			observations: "Alergia ao pólen.\nSó às terças.",
		}),
	);
});
afterEach(cleanup);

describe("EnrollmentDetailPage", () => {
	it("shows what the parent sent", async () => {
		renderPage();

		expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("João Silva");
		expect(fetchAdminEnrollment).toHaveBeenCalledWith("sub-1");
		expect(screen.getByText("Inscrito em 01/07/2026 · Época: 2026/2027")).toBeInTheDocument();
		expect(section("Atleta").getByText(/131/)).toBeInTheDocument();
		const guardian = section("Encarregado de educação");
		expect(guardian.getByText("maria@example.com")).toBeInTheDocument();
		expect(guardian.getByText("Sim")).toBeInTheDocument();
		expect(section("Observações").getByText(/Só às terças\./)).toHaveClass("whitespace-pre-line");
	});

	it("has the answers about the athlete's image and the Colégio's educators, if they were asked", async () => {
		const answer = (label: string) =>
			section("Atleta").queryByText(label)?.parentElement?.textContent;
		vi.mocked(fetchAdminEnrollment).mockResolvedValueOnce(
			sentEnrollment({
				athlete: { isEducatorChild: true },
				consents: { data: true, image: null },
			}),
		);
		renderPage();
		await screen.findByRole("heading", { level: 1 });
		expect(answer("Autorização de imagem")).toMatch(/Não$/);
		expect(answer("Filho de educador(a) do Colégio")).toMatch(/Sim$/);
		cleanup();

		vi.mocked(fetchAdminEnrollment).mockResolvedValueOnce(
			sentEnrollment({ consents: { data: null, image: null } }),
		);
		renderPage();
		await screen.findByRole("heading", { level: 1 });
		expect(answer("Autorização de imagem")).toBeUndefined();
		expect(answer("Filho de educador(a) do Colégio")).toBeUndefined();
	});

	it("says which activities were chosen, their price and which had no place", async () => {
		renderPage();
		await screen.findByRole("heading", { level: 1 });

		const [futsal, chess] = section("Atividades").getAllByRole("listitem");
		expect(futsal).toHaveTextContent(/^Futsal · Petizes28,00\s€\/mês$/);
		expect(chess).toHaveTextContent(/^Xadrez · IniciaçãoLista de espera20,00\s€\/mês$/);
	});

	it("changes nothing here: it opens the athlete's page instead", async () => {
		renderPage();

		await userEvent.click(await screen.findByRole("link", { name: "Abrir ficha do atleta" }));

		expect(screen.getByText("Ficha do atleta")).toBeInTheDocument();
	});

	it("has no edit or delete button", async () => {
		renderPage();
		await screen.findByRole("heading", { level: 1 });

		expect(screen.queryByRole("button", { name: /Editar|Eliminar/ })).not.toBeInTheDocument();
	});

	it("says there were no observations, and copes with a saved copy that lacks some data", async () => {
		// Given: no school year, and an activity that is gone, whose name is all that was kept
		vi.mocked(fetchAdminEnrollment).mockResolvedValue(
			sentEnrollment({
				athlete: { schoolYear: null },
				activities: [sentActivity({ sport: "Futsal Extinto", level: "", monthlyFee: null })],
			}),
		);

		renderPage();

		expect(await screen.findByText("Sem observações.")).toBeInTheDocument();
		expect(screen.getByText(/Sem ano escolar/)).toBeInTheDocument();
		expect(section("Atividades").getByRole("listitem")).toHaveTextContent(/^Futsal Extinto$/);
	});

	it("goes back to the page someone came from, or to the list", async () => {
		renderPage();
		await userEvent.click(await screen.findByRole("button", { name: "Voltar" }));
		expect(screen.getByText("Lista de inscrições")).toBeInTheDocument();
	});

	it("offers to try again when it cannot load", async () => {
		vi.mocked(fetchAdminEnrollment).mockRejectedValueOnce(new Error("offline"));
		renderPage();

		await userEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }));

		expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("João Silva");
	});
});
