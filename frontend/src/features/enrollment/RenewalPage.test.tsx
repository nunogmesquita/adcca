import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { fetchAthleteRenewalData } from "@/api/client";
import { getParentVerificationToken } from "@/api/parentVerification";
import { RenewalPage } from "./RenewalPage";

beforeAll(() => {
	Element.prototype.scrollIntoView = vi.fn();
});

const mockNavigate = vi.fn();

vi.mock("react-router", async () => {
	const actual = await vi.importActual("react-router");
	return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock("@/api/client", () => ({
	fetchAthleteRenewalData: vi.fn(),
	fetchActivities: vi.fn().mockResolvedValue([]),
	fetchActiveSeason: vi.fn().mockResolvedValue({ name: "2026/2027" }),
	submitEnrollment: vi.fn(),
	submitRenewal: vi.fn(),
}));

vi.mock("@/api/parentVerification", () => ({
	getParentVerificationToken: vi.fn(() => "verified-token"),
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
	vi.mocked(getParentVerificationToken).mockReturnValue("verified-token");
});

const mockRenewalData = {
	id: "abc-123",
	name: "João Silva",
	birthDate: "2017-05-15",
	gender: "M",
	schoolYear: "ANO_1",
	suggestedSchoolYear: "ANO_2",
	nif: "123456789",
	cc: null,
	ccValidity: null,
	niss: null,
	healthNumber: null,
	address: "Rua das Flores 10",
	zipCode: "4780-035",
	city: "Famalicão",
	phone: null,
	height: 120,
	weight: 25,
	caldinhasStudent: true,
	parent: {
		name: "Maria Silva",
		email: "maria@example.pt",
		phone: "912345678",
		nif: "987654321",
		cc: null,
		ccValidity: null,
		relation: "MAE",
		whatsAppConsent: true,
	},
	documents: [],
	alreadyEnrolledInActiveSeason: false,
};

function renderRenewalPage(athleteId = "abc-123") {
	return render(
		<MemoryRouter initialEntries={[`/inscricoes/renovacao/${athleteId}`]}>
			<Routes>
				<Route path="/inscricoes/renovacao/:id" element={<RenewalPage />} />
			</Routes>
		</MemoryRouter>,
	);
}

describe("RenewalPage", () => {
	it("should show loading state initially", () => {
		// Given
		vi.mocked(fetchAthleteRenewalData).mockReturnValue(new Promise(() => {}));

		// When
		renderRenewalPage();

		// Then
		expect(screen.getByText("A carregar dados do atleta...")).toBeInTheDocument();
	});

	it("should show error state when fetch fails", async () => {
		// Given
		vi.mocked(fetchAthleteRenewalData).mockRejectedValue(new Error("Not found"));

		// When
		renderRenewalPage();

		// Then
		await waitFor(() => {
			expect(screen.getByText("Not found")).toBeInTheDocument();
		});
	});

	it("should show back button on error state", async () => {
		// Given
		vi.mocked(fetchAthleteRenewalData).mockRejectedValue(new Error("Not found"));

		// When
		renderRenewalPage();

		// Then
		await waitFor(() => {
			expect(screen.getByText("← Voltar")).toBeInTheDocument();
		});
	});

	it.each([
		["name", "João Silva"],
		["birth date", "2017-05-15"],
		["address", "Rua das Flores 10"],
	])("should prefill athlete %s after data loads", async (_field, expectedValue) => {
		// Given
		vi.mocked(fetchAthleteRenewalData).mockResolvedValue(mockRenewalData);

		// When
		renderRenewalPage();

		// Then
		await waitFor(() => {
			expect(screen.getByDisplayValue(expectedValue)).toBeInTheDocument();
		});
	});

	it("should prefill athlete gender after data loads", async () => {
		// Given
		vi.mocked(fetchAthleteRenewalData).mockResolvedValue(mockRenewalData);

		// When
		renderRenewalPage();

		// Then
		await waitFor(() => {
			const select = screen.getByDisplayValue("Masculino");
			expect(select).toBeInTheDocument();
		});
	});

	it("should call fetchAthleteRenewalData with route param id", async () => {
		// Given
		vi.mocked(fetchAthleteRenewalData).mockResolvedValue(mockRenewalData);

		// When
		renderRenewalPage("test-id-456");

		// Then
		await waitFor(() => {
			expect(fetchAthleteRenewalData).toHaveBeenCalledWith("test-id-456", "verified-token");
		});
	});

	it("should send an unverified parent back to verification without fetching", async () => {
		// Given
		vi.mocked(getParentVerificationToken).mockReturnValue(undefined);

		// When
		renderRenewalPage("test-id-456");

		// Then
		await waitFor(() => {
			expect(mockNavigate).toHaveBeenCalledWith("/inscricoes/renovacao", { replace: true });
		});
		expect(fetchAthleteRenewalData).not.toHaveBeenCalled();
	});

	it("should render step indicator after data loads", async () => {
		// Given
		vi.mocked(fetchAthleteRenewalData).mockResolvedValue(mockRenewalData);

		// When
		renderRenewalPage();

		// Then
		await waitFor(() => {
			expect(screen.getByText("Dados do/a atleta")).toBeInTheDocument();
		});
	});
});
