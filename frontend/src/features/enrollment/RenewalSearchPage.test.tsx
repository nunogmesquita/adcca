import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RenewalSearchPage } from "./RenewalSearchPage";

const mockNavigate = vi.fn();

vi.mock("react-router-dom", async () => {
	const actual = await vi.importActual("react-router-dom");
	return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock("@/api/client", () => ({
	searchAthletes: vi.fn(),
}));

import { searchAthletes } from "@/api/client";

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

beforeEach(() => {
	vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
	vi.useRealTimers();
});

function renderPage() {
	return render(
		<MemoryRouter>
			<RenewalSearchPage />
		</MemoryRouter>,
	);
}

describe("RenewalSearchPage", () => {
	it("should render page title and search input", () => {
		// Given / When
		renderPage();

		// Then
		expect(screen.getByText("Renovação de inscrição")).toBeInTheDocument();
		expect(screen.getByPlaceholderText("Nome do/a atleta...")).toBeInTheDocument();
	});

	it("should render back button", () => {
		// Given / When
		renderPage();

		// Then
		expect(screen.getByText("← Voltar")).toBeInTheDocument();
	});

	it("should navigate back to /inscricoes when back button clicked", async () => {
		// Given
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		renderPage();

		// When
		await user.click(screen.getByText("← Voltar"));

		// Then
		expect(mockNavigate).toHaveBeenCalledWith("/inscricoes");
	});

	it("should search athletes when typing 3+ chars", async () => {
		// Given
		const mockResults = [{ id: "abc-123", name: "João Silva", birthDate: "2017-05-15" }];
		vi.mocked(searchAthletes).mockResolvedValue(mockResults);
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		renderPage();

		// When
		await user.type(screen.getByPlaceholderText("Nome do/a atleta..."), "João");
		vi.advanceTimersByTime(300);

		// Then
		await waitFor(() => {
			expect(searchAthletes).toHaveBeenCalledWith("João");
		});
	});

	it("should display search results with name and formatted date", async () => {
		// Given
		const mockResults = [{ id: "abc-123", name: "João Silva", birthDate: "2017-05-15" }];
		vi.mocked(searchAthletes).mockResolvedValue(mockResults);
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		renderPage();

		// When
		await user.type(screen.getByPlaceholderText("Nome do/a atleta..."), "João");
		vi.advanceTimersByTime(300);

		// Then
		await waitFor(() => {
			expect(screen.getByText("João Silva")).toBeInTheDocument();
			expect(screen.getByText("15/05/2017")).toBeInTheDocument();
		});
	});

	it("should navigate to renewal page on athlete select", async () => {
		// Given
		const mockResults = [{ id: "abc-123", name: "João Silva", birthDate: "2017-05-15" }];
		vi.mocked(searchAthletes).mockResolvedValue(mockResults);
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		renderPage();

		// When
		await user.type(screen.getByPlaceholderText("Nome do/a atleta..."), "João");
		vi.advanceTimersByTime(300);
		await waitFor(() => {
			expect(screen.getByText("João Silva")).toBeInTheDocument();
		});
		await user.click(screen.getByText("João Silva"));

		// Then
		expect(mockNavigate).toHaveBeenCalledWith("/inscricoes/renovacao/abc-123");
	});

	it("should show no results message when search returns empty", async () => {
		// Given
		vi.mocked(searchAthletes).mockResolvedValue([]);
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		renderPage();

		// When
		await user.type(screen.getByPlaceholderText("Nome do/a atleta..."), "xyz");
		vi.advanceTimersByTime(300);

		// Then
		await waitFor(() => {
			expect(screen.getByText("Nenhum atleta encontrado")).toBeInTheDocument();
		});
	});
});
