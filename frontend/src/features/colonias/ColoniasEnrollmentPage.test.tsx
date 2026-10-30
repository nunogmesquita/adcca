import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchOpenColoniasEditions } from "@/api/colonias";
import { ColoniasEnrollmentPage } from "./ColoniasEnrollmentPage";

vi.mock("@/api/colonias", () => ({
	fetchOpenColoniasEditions: vi.fn().mockResolvedValue([{ id: "e1" }]),
	submitColoniasEnrollment: vi.fn().mockResolvedValue({}),
}));

async function renderPage() {
	render(
		<MemoryRouter>
			<ColoniasEnrollmentPage />
		</MemoryRouter>,
	);
	await act(async () => {});
}

describe("ColoniasEnrollmentPage - persistence", () => {
	beforeEach(() => {
		sessionStorage.clear();
		vi.useFakeTimers();
	});

	afterEach(() => {
		cleanup();
		vi.useRealTimers();
	});

	it("renders at initial step when no persisted data", async () => {
		await renderPage();

		expect(screen.getByText("Tipo de inscrição")).toBeInTheDocument();
	});

	it("does not restore step from sessionStorage on fresh mount", async () => {
		const stored = {
			step: "parent",
			isAdccaAthlete: false,
			childName: "Maria",
			childBirthDate: "2016-05-10",
			schoolYear: "ANO_3",
			parentName: "",
			parentEmail: "",
			parentPhone: "",
			selectedEditionId: null,
			observations: "",
		};
		sessionStorage.setItem("enrollment:colonias", JSON.stringify(stored));

		await renderPage();

		// Should show the first step, not the persisted parent step
		expect(screen.getByText("Tipo de inscrição")).toBeInTheDocument();
	});

	it("does not restore success step from sessionStorage", async () => {
		const stored = {
			step: "success",
			isAdccaAthlete: false,
			childName: "Maria",
			childBirthDate: "2016-05-10",
			schoolYear: "",
			parentName: "",
			parentEmail: "",
			parentPhone: "",
			selectedEditionId: null,
			observations: "",
		};
		sessionStorage.setItem("enrollment:colonias", JSON.stringify(stored));

		await renderPage();

		// Should fall back to childType (initial step)
		expect(screen.getByText("Tipo de inscrição")).toBeInTheDocument();
	});
});

describe("ColoniasEnrollmentPage - editions", () => {
	afterEach(cleanup);

	it("shows neither the steps nor the banner until the editions are known", () => {
		vi.mocked(fetchOpenColoniasEditions).mockReturnValueOnce(new Promise(() => {}));

		render(
			<MemoryRouter>
				<ColoniasEnrollmentPage />
			</MemoryRouter>,
		);

		expect(screen.getByText("A carregar...")).toBeInTheDocument();
		expect(screen.queryByText("Tipo de inscrição")).toBeNull();
		expect(screen.queryByText("Inscrições fechadas")).toBeNull();
	});

	it("shows only the closed banner when no edition is open", async () => {
		vi.mocked(fetchOpenColoniasEditions).mockResolvedValueOnce([]);

		await renderPage();

		expect(screen.getByText("Inscrições fechadas")).toBeInTheDocument();
		expect(screen.queryByText("Tipo de inscrição")).toBeNull();
		expect(screen.getByRole("link", { name: "← Voltar" })).toHaveAttribute("href", "/inscricoes");
	});

	it("offers a way back from the first step", async () => {
		await renderPage();

		expect(screen.getByRole("button", { name: "← Voltar" })).toBeInTheDocument();
	});

	it("does not call a failed request closed, and can retry it", async () => {
		vi.mocked(fetchOpenColoniasEditions).mockRejectedValueOnce(new Error("offline"));

		await renderPage();

		expect(screen.queryByText("Inscrições fechadas")).toBeNull();
		await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
		expect(await screen.findByText("Tipo de inscrição")).toBeInTheDocument();
	});
});
