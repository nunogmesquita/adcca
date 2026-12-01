import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LoginPage } from "./LoginPage";

vi.mock("../../auth/AuthContext", () => ({
	useAuth: () => ({
		user: null,
		login: vi.fn().mockResolvedValue({ status: "SUCCESS" }),
	}),
}));

vi.mock("react-router", async () => {
	const actual = await vi.importActual("react-router");
	return { ...actual, useNavigate: () => vi.fn(), Navigate: () => null };
});

describe("LoginPage", () => {
	afterEach(cleanup);

	it("should render login form with email and password fields", () => {
		render(
			<MemoryRouter>
				<LoginPage />
			</MemoryRouter>,
		);

		expect(screen.getByLabelText("Email")).toBeInTheDocument();
		expect(screen.getByLabelText("Palavra-passe")).toBeInTheDocument();
		expect(screen.getAllByText("Entrar").length).toBeGreaterThan(0);
	});

	it("should render ADCCA logo and title", () => {
		render(
			// Without a festivity, so the plain subtitle shows in December and around Easter too.
			<MemoryRouter initialEntries={["/login?festa=nenhuma"]}>
				<LoginPage />
			</MemoryRouter>,
		);

		expect(screen.getAllByText("Iniciar sessão").length).toBeGreaterThan(0);
		expect(screen.getAllByText("Área reservada ADCCA").length).toBeGreaterThan(0);
	});

	it.each([
		["inatividade", "A sessão foi terminada por inatividade. Inicie sessão novamente."],
		["expirada", "A sessão expirou. Inicie sessão novamente."],
	])("explains why the session ended (motivo=%s)", (motivo, message) => {
		render(
			<MemoryRouter initialEntries={[`/login?motivo=${motivo}&festa=nenhuma`]}>
				<LoginPage />
			</MemoryRouter>,
		);

		expect(screen.getByRole("status")).toHaveTextContent(message);
	});

	it("shows no session message for an unknown or missing reason", () => {
		render(
			<MemoryRouter initialEntries={["/login?motivo=outro&festa=nenhuma"]}>
				<LoginPage />
			</MemoryRouter>,
		);

		expect(screen.queryByRole("status")).not.toBeInTheDocument();
	});

	it("links staff to the password recovery page, and only on the staff tab", async () => {
		render(
			<MemoryRouter>
				<LoginPage />
			</MemoryRouter>,
		);

		expect(screen.getByRole("link", { name: "Esqueceu-se da palavra-passe?" })).toHaveAttribute(
			"href",
			"/recuperar-password",
		);

		cleanup();
		render(
			<MemoryRouter initialEntries={["/login?perfil=encarregado"]}>
				<LoginPage />
			</MemoryRouter>,
		);
		expect(
			screen.queryByRole("link", { name: "Esqueceu-se da palavra-passe?" }),
		).not.toBeInTheDocument();
	});

	it("tells staff the password was changed after a reset", () => {
		render(
			<MemoryRouter initialEntries={["/login?palavra-passe=alterada&festa=nenhuma"]}>
				<LoginPage />
			</MemoryRouter>,
		);

		expect(screen.getByRole("status")).toHaveTextContent(
			"Palavra-passe alterada. Entre com a nova palavra-passe.",
		);
	});

	it("opens the parent option from the portal link and asks for the email, not a password", () => {
		render(
			<MemoryRouter initialEntries={["/login?perfil=encarregado"]}>
				<LoginPage />
			</MemoryRouter>,
		);

		expect(screen.getByRole("radio", { name: /Encarregado de educação/ })).toBeChecked();
		expect(screen.queryByLabelText("Palavra-passe")).not.toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Fazer uma inscrição" })).toHaveAttribute(
			"href",
			"/inscricoes",
		);
	});

	it("says the portal session ended when sent back from it", () => {
		render(
			<MemoryRouter initialEntries={["/login?perfil=encarregado&sessao=terminou&festa=nenhuma"]}>
				<LoginPage />
			</MemoryRouter>,
		);

		expect(screen.getByText(/A sessão do portal terminou/)).toBeInTheDocument();
	});

	it("says the email has no enrolments, not that the session ended, when it has no family", () => {
		render(
			<MemoryRouter
				initialEntries={["/login?perfil=encarregado&sessao=sem-inscricoes&festa=nenhuma"]}
			>
				<LoginPage />
			</MemoryRouter>,
		);

		expect(
			screen.getByText(/Não encontramos inscrições feitas com este email/),
		).toBeInTheDocument();
		expect(screen.queryByText(/A sessão do portal terminou/)).toBeNull();
	});
	it("dresses up for Natal on ?festa=natal, with the bolo-rei after the form", () => {
		render(
			<MemoryRouter initialEntries={["/login?festa=natal"]}>
				<LoginPage />
			</MemoryRouter>,
		);

		expect(screen.getByText("Boas Festas da família ADCCA")).toBeInTheDocument();
		const cake = screen.getByRole("button", { name: "Uma fatia de bolo-rei" });
		const submit = screen.getByRole("button", { name: "Entrar" });
		expect(submit.compareDocumentPosition(cake) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	});

	it("hides three eggs on ?festa=pascoa", () => {
		render(
			<MemoryRouter initialEntries={["/login?festa=pascoa"]}>
				<LoginPage />
			</MemoryRouter>,
		);

		expect(screen.getByText("Boa Páscoa da família ADCCA")).toBeInTheDocument();
		expect(screen.getAllByRole("button", { name: "Ovo escondido" })).toHaveLength(3);
	});

	it("stays plain on ?festa=nenhuma", () => {
		render(
			<MemoryRouter initialEntries={["/login?festa=nenhuma"]}>
				<LoginPage />
			</MemoryRouter>,
		);

		expect(screen.queryByRole("button", { name: "Uma fatia de bolo-rei" })).toBeNull();
		expect(screen.queryByRole("button", { name: "Ovo escondido" })).toBeNull();
	});
});
