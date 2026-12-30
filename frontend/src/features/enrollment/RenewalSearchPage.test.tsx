import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { confirmVerificationCode, fetchMyAthletes, requestVerificationCode } from "@/api/client";
import { foundAthlete } from "./enrollmentFixtures";
import { RenewalSearchPage } from "./RenewalSearchPage";

const mockNavigate = vi.fn();

vi.mock("react-router", async () => {
	const actual = await vi.importActual("react-router");
	return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock("@/api/client", () => ({
	requestVerificationCode: vi.fn(),
	confirmVerificationCode: vi.fn(),
	fetchMyAthletes: vi.fn(),
	fetchActiveSeason: vi.fn().mockResolvedValue({ name: "2026/2027" }),
}));

vi.mock("@/api/parentVerification", () => ({
	setParentVerificationToken: vi.fn(),
	getParentVerificationToken: vi.fn(),
	clearParentVerificationToken: vi.fn(),
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const mockAthlete = foundAthlete({
	id: "abc-123",
	name: "João Silva",
	birthDate: "2017-05-15",
	gender: "M",
});

function renderPage() {
	return render(
		<MemoryRouter>
			<RenewalSearchPage />
		</MemoryRouter>,
	);
}

describe("RenewalSearchPage (OTP-gated)", () => {
	it("should render the verification email step first (no public name search)", () => {
		renderPage();

		expect(screen.getByText("Renovação de inscrição")).toBeInTheDocument();
		expect(screen.getByLabelText("Email")).toBeInTheDocument();
		expect(screen.getByText("Enviar código")).toBeInTheDocument();
		expect(screen.queryByPlaceholderText("Nome do/a atleta...")).not.toBeInTheDocument();
	});

	it("has one way back, keeping the chosen activity", () => {
		render(
			<MemoryRouter initialEntries={["/inscricoes/renovacao?modalidade=FUTSAL&escalao=SUB10"]}>
				<RenewalSearchPage />
			</MemoryRouter>,
		);

		expect(screen.getByRole("link", { name: "Voltar" })).toHaveAttribute(
			"href",
			"/inscricoes?modalidade=FUTSAL&escalao=SUB10",
		);
	});

	it("should request a code then confirm and list the parent's own athletes", async () => {
		vi.mocked(requestVerificationCode).mockResolvedValue(undefined);
		vi.mocked(confirmVerificationCode).mockResolvedValue({ token: "tok", expiresInMinutes: 20 });
		vi.mocked(fetchMyAthletes).mockResolvedValue([mockAthlete]);
		const user = userEvent.setup();
		renderPage();

		await user.type(screen.getByLabelText("Email"), "maria@test.com");
		await user.click(screen.getByText("Enviar código"));

		await waitFor(() => expect(requestVerificationCode).toHaveBeenCalledWith("maria@test.com"));

		await user.type(screen.getByLabelText("Código de verificação"), "123456");
		await user.click(screen.getByText("Confirmar"));

		await waitFor(() => {
			expect(confirmVerificationCode).toHaveBeenCalledWith("maria@test.com", "123456");
			expect(screen.getByText("João Silva")).toBeInTheDocument();
			expect(screen.getByText("15/05/2017")).toBeInTheDocument();
		});
	});

	it("should navigate to the renewal page when an owned athlete is selected", async () => {
		vi.mocked(requestVerificationCode).mockResolvedValue(undefined);
		vi.mocked(confirmVerificationCode).mockResolvedValue({ token: "tok", expiresInMinutes: 20 });
		vi.mocked(fetchMyAthletes).mockResolvedValue([mockAthlete]);
		const user = userEvent.setup();
		renderPage();

		await user.type(screen.getByLabelText("Email"), "maria@test.com");
		await user.click(screen.getByText("Enviar código"));
		await waitFor(() => expect(requestVerificationCode).toHaveBeenCalled());
		await user.type(screen.getByLabelText("Código de verificação"), "123456");
		await user.click(screen.getByText("Confirmar"));
		await waitFor(() => expect(screen.getByText("João Silva")).toBeInTheDocument());

		await user.click(screen.getByText("João Silva"));

		expect(mockNavigate).toHaveBeenCalledWith("/inscricoes/renovacao/abc-123");
	});

	it("should show an empty-state message when the email owns no athletes", async () => {
		vi.mocked(requestVerificationCode).mockResolvedValue(undefined);
		vi.mocked(confirmVerificationCode).mockResolvedValue({ token: "tok", expiresInMinutes: 20 });
		vi.mocked(fetchMyAthletes).mockResolvedValue([]);
		const user = userEvent.setup();
		renderPage();

		await user.type(screen.getByLabelText("Email"), "maria@test.com");
		await user.click(screen.getByText("Enviar código"));
		await waitFor(() => expect(requestVerificationCode).toHaveBeenCalled());
		await user.type(screen.getByLabelText("Código de verificação"), "123456");
		await user.click(screen.getByText("Confirmar"));

		await waitFor(() => {
			expect(
				screen.getByText("Não encontrámos atletas associados a este email."),
			).toBeInTheDocument();
		});
	});
});
