import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProfilePage } from "./ProfilePage";

const mockUpdateProfile = vi.fn().mockResolvedValue(undefined);
const mockChangePassword = vi.fn().mockResolvedValue(undefined);

vi.mock("@/auth/AuthContext", () => ({
	useAuth: () => ({
		user: { name: "João Silva", email: "joao@adcca.pt" },
		updateProfile: mockUpdateProfile,
		changePassword: mockChangePassword,
	}),
}));

function renderPage() {
	return render(
		<MemoryRouter>
			<ProfilePage />
		</MemoryRouter>,
	);
}

function getPasswordSection() {
	const heading = screen.getAllByRole("heading", { name: "Alterar palavra-passe" })[0];
	const section = heading?.closest("section");
	if (!section) throw new Error("Password section not found");
	return section;
}

describe("ProfilePage", () => {
	afterEach(() => cleanup());

	it("should render page title and both sections", () => {
		renderPage();

		expect(screen.getByText("O meu perfil")).toBeInTheDocument();
		expect(screen.getByText("Informação pessoal")).toBeInTheDocument();
		expect(screen.getAllByText("Alterar palavra-passe").length).toBeGreaterThan(0);
	});

	it("should pre-fill name field with current user name", () => {
		renderPage();

		expect(screen.getByRole("textbox", { name: /Nome/ })).toHaveValue("João Silva");
	});

	it("should show success message after updating profile", async () => {
		const user = userEvent.setup();
		renderPage();

		const nameInput = screen.getByRole("textbox", { name: /Nome/ });
		await user.clear(nameInput);
		await user.type(nameInput, "João Novo");
		await user.click(screen.getByRole("button", { name: "Guardar" }));

		await waitFor(() => {
			expect(screen.getByText("Perfil atualizado com sucesso.")).toBeInTheDocument();
		});
		expect(mockUpdateProfile).toHaveBeenCalledWith({ name: "João Novo" });
	});

	it("should show error message when updateProfile fails", async () => {
		mockUpdateProfile.mockRejectedValueOnce(new Error("Erro de rede"));
		const user = userEvent.setup();
		renderPage();

		await user.click(screen.getByRole("button", { name: "Guardar" }));

		await waitFor(() => {
			expect(screen.getByText("Erro de rede")).toBeInTheDocument();
		});
	});

	it("should show error when new passwords do not match", async () => {
		const user = userEvent.setup();
		renderPage();
		const passwordSection = getPasswordSection();

		await user.type(screen.getByLabelText("Palavra-passe atual"), "antiga123");
		await user.type(screen.getByLabelText("Nova palavra-passe"), "nova1234");
		await user.type(screen.getByLabelText("Confirmar nova palavra-passe"), "diferente");
		await user.click(within(passwordSection).getByRole("button"));

		expect(screen.getByText("As palavras-passe não coincidem.")).toBeInTheDocument();
		expect(mockChangePassword).not.toHaveBeenCalled();
	});

	it("should show error when new password is too short", async () => {
		const user = userEvent.setup();
		renderPage();
		const passwordSection = getPasswordSection();

		await user.type(screen.getByLabelText("Palavra-passe atual"), "antiga123");
		await user.type(screen.getByLabelText("Nova palavra-passe"), "curta");
		await user.type(screen.getByLabelText("Confirmar nova palavra-passe"), "curta");
		await user.click(within(passwordSection).getByRole("button"));

		expect(
			screen.getByText("A palavra-passe deve ter pelo menos 12 caracteres."),
		).toBeInTheDocument();
		expect(mockChangePassword).not.toHaveBeenCalled();
	});

	it("should show success and clear fields after changing password", async () => {
		const user = userEvent.setup();
		renderPage();
		const passwordSection = getPasswordSection();

		await user.type(screen.getByLabelText("Palavra-passe atual"), "antiga123");
		await user.type(screen.getByLabelText("Nova palavra-passe"), "novaNovaSegura1");
		await user.type(screen.getByLabelText("Confirmar nova palavra-passe"), "novaNovaSegura1");
		await user.click(within(passwordSection).getByRole("button"));

		await waitFor(() => {
			expect(screen.getByText("Palavra-passe alterada com sucesso.")).toBeInTheDocument();
		});
		expect(mockChangePassword).toHaveBeenCalledWith("antiga123", "novaNovaSegura1");
		expect(screen.getByLabelText("Palavra-passe atual")).toHaveValue("");
		expect(screen.getByLabelText("Nova palavra-passe")).toHaveValue("");
		expect(screen.getByLabelText("Confirmar nova palavra-passe")).toHaveValue("");
	});

	it("should show error message when changePassword fails", async () => {
		mockChangePassword.mockRejectedValueOnce(new Error("Palavra-passe incorreta"));
		const user = userEvent.setup();
		renderPage();
		const passwordSection = getPasswordSection();

		await user.type(screen.getByLabelText("Palavra-passe atual"), "errada123");
		await user.type(screen.getByLabelText("Nova palavra-passe"), "novaNovaSegura1");
		await user.type(screen.getByLabelText("Confirmar nova palavra-passe"), "novaNovaSegura1");
		await user.click(within(passwordSection).getByRole("button"));

		await waitFor(() => {
			expect(screen.getByText("Palavra-passe incorreta")).toBeInTheDocument();
		});
	});
});
