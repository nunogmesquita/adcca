import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchAdminEnrollments } from "@/api/enrollments";
import { EnrollmentsPage } from "./EnrollmentsPage";
import { sentActivity, sentEnrollment } from "./sentEnrollment.test-utils";

vi.mock("@/api/enrollments", () => ({ fetchAdminEnrollments: vi.fn() }));
vi.mock("@/api/seasons", () => ({
	fetchSeasons: vi.fn().mockResolvedValue([{ id: "s1", name: "2026/2027", active: true }]),
}));

const JOAO = sentEnrollment({
	activities: [sentActivity(), sentActivity({ sport: "Xadrez", level: "Iniciação" })],
});
const ANA = sentEnrollment({
	id: "sub-2",
	athlete: { name: "Ana Pereira", gender: "F" },
	parent: { name: "Carlos Pereira", email: "carlos@example.com" },
	activities: [sentActivity({ sport: "Voleibol", level: "Minis" })],
});

function renderPage() {
	render(
		<MemoryRouter>
			<EnrollmentsPage />
		</MemoryRouter>,
	);
}

beforeEach(() => {
	sessionStorage.clear();
	vi.mocked(fetchAdminEnrollments).mockResolvedValue([JOAO, ANA]);
});
afterEach(cleanup);

describe("EnrollmentsPage", () => {
	it("lists what each parent sent, and every row opens it", async () => {
		renderPage();

		const joao = (await screen.findAllByText("João Silva"))[0]?.closest("tr") as HTMLElement;
		// The link lies over the cell, out of the accessibility tree: the row itself opens with Enter.
		expect(within(joao).getAllByRole("link", { hidden: true })[0]).toHaveAttribute(
			"href",
			"/admin/inscricoes/sub-1",
		);
		expect(screen.getAllByText("maria@example.com").length).toBeGreaterThan(0);
		expect(screen.getAllByText("Xadrez").length).toBeGreaterThan(0);
		expect(screen.getAllByText("Voleibol").length).toBeGreaterThan(0);
	});

	it("leaves out the enrolments the club made itself", async () => {
		vi.mocked(fetchAdminEnrollments).mockResolvedValue([JOAO, { ...ANA, byClub: true }]);

		renderPage();

		expect((await screen.findAllByText("João Silva")).length).toBeGreaterThan(0);
		expect(screen.queryByText("Ana Pereira")).not.toBeInTheDocument();
	});

	it("offers nothing that changes them", async () => {
		renderPage();
		await screen.findAllByText("João Silva");

		expect(screen.queryByRole("button", { name: "Nova inscrição" })).not.toBeInTheDocument();
		expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
	});

	it("finds an enrolment by the guardian's name", async () => {
		renderPage();
		await screen.findAllByText("João Silva");

		await userEvent.type(
			screen.getByPlaceholderText("Pesquisar por nome do atleta ou EE"),
			"carlos",
		);

		expect((await screen.findAllByText("Ana Pereira")).length).toBeGreaterThan(0);
		expect(screen.queryByText("João Silva")).not.toBeInTheDocument();
	});
});
