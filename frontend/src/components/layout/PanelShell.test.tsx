import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type PanelNavItem, PanelShell } from "./PanelShell";

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

const nav: PanelNavItem[] = [
	{ to: "/painel", label: "Início", icon: "home", end: true },
	{
		to: "/painel/atividades",
		label: "Atividades",
		icon: "event",
		children: [{ to: "/painel/horarios", label: "Horários" }],
	},
];

function shell(props: Partial<React.ComponentProps<typeof PanelShell>> = {}, path = "/painel") {
	return render(
		<MemoryRouter initialEntries={[path]}>
			<PanelShell
				roleLabel="Treinador"
				userName="Rui"
				nav={nav}
				footerLinks={[{ to: "/painel/perfil", label: "O meu perfil" }]}
				onLogout={() => {}}
				logoutLabel="Terminar sessão"
				orgName="ADCCA"
				{...props}
			>
				<p>Conteúdo</p>
			</PanelShell>
		</MemoryRouter>,
	);
}

describe("PanelShell", () => {
	it("shows the page, the navigation with its sub-links and the account links", () => {
		shell();

		expect(screen.getByText("Conteúdo")).toBeInTheDocument();
		const sidebar = screen.getAllByRole("navigation", { name: "Navegação principal" })[0];
		expect(within(sidebar).getByRole("link", { name: "Início" })).toHaveAttribute(
			"href",
			"/painel",
		);
		expect(within(sidebar).getByRole("link", { name: "Horários" })).toHaveAttribute(
			"href",
			"/painel/horarios",
		);
		expect(screen.getByRole("link", { name: "O meu perfil" })).toBeInTheDocument();
		expect(screen.queryByText(/@/)).toBeNull();
	});

	it("collapses the sidebar to icons with a labelled toggle", () => {
		shell();

		fireEvent.click(screen.getByRole("button", { name: "Recolher menu lateral" }));

		const toggle = screen.getByRole("button", { name: "Expandir menu lateral" });
		expect(toggle).toHaveAttribute("aria-expanded", "false");
		const sidebar = screen.getAllByRole("navigation", { name: "Navegação principal" })[0];
		expect(within(sidebar).getByRole("link", { name: "Início" })).toHaveAttribute(
			"title",
			"Início",
		);
		expect(within(sidebar).queryByRole("link", { name: "Horários" })).toBeNull();
	});

	it("starts collapsed on a narrow screen", () => {
		vi.stubGlobal(
			"matchMedia",
			vi.fn().mockReturnValue({ matches: true, addEventListener() {}, removeEventListener() {} }),
		);

		shell();

		expect(screen.getByRole("button", { name: "Expandir menu lateral" })).toBeInTheDocument();
		vi.unstubAllGlobals();
	});

	it("opens the full navigation from the phone menu button", () => {
		shell();

		fireEvent.click(screen.getByRole("button", { name: "Abrir menu" }));

		const dialog = screen.getByRole("dialog");
		expect(within(dialog).getByRole("link", { name: "Atividades" })).toBeInTheDocument();
		expect(within(dialog).getByRole("button", { name: "Terminar sessão" })).toBeInTheDocument();
	});

	it("logs out from the account links", () => {
		const onLogout = vi.fn();
		shell({ onLogout });

		fireEvent.click(screen.getAllByRole("button", { name: "Terminar sessão" })[0]);

		expect(onLogout).toHaveBeenCalledOnce();
	});

	it("offers the other panel to people who may use both", () => {
		shell({ switchPanel: { to: "/admin", label: "Painel de administração" } });

		expect(screen.getByRole("link", { name: "Painel de administração" })).toHaveAttribute(
			"href",
			"/admin",
		);
	});

	it("ends the tab bar with a button that opens the full menu", () => {
		shell({ tabs: [nav[0]], moreTab: { label: "Mais" } });

		const tabs = screen.getByRole("navigation", { name: "Secções principais" });
		fireEvent.click(within(tabs).getByRole("button", { name: "Mais" }));

		expect(
			within(screen.getByRole("dialog")).getByRole("link", { name: "Atividades" }),
		).toBeInTheDocument();
	});

	it("has no bottom tab bar unless tabs are given", () => {
		shell();

		expect(screen.queryByRole("navigation", { name: "Secções principais" })).toBeNull();
	});

	it("shows the tab bar with the active destination highlighted", () => {
		shell({ tabs: [nav[0], nav[1]] }, "/painel/atividades");

		const tabs = screen.getByRole("navigation", { name: "Secções principais" });
		expect(within(tabs).getAllByRole("link")).toHaveLength(2);
		expect(within(tabs).getByRole("link", { name: /Atividades/ })).toHaveClass("text-primary");
		expect(within(tabs).getByRole("link", { name: /Início/ })).toHaveClass("text-text-light");
	});

	it("shows a banner above the page", () => {
		shell({ banner: <p>Sem época ativa</p> });

		expect(screen.getByText("Sem época ativa")).toBeInTheDocument();
	});

	it("names the signed-in person by first and last name only", () => {
		shell({ roleLabel: "Admin", userName: "Paulo Couto Cardoso" });
		expect(screen.getAllByText("Admin · Paulo Cardoso").length).toBeGreaterThan(0);
		expect(screen.queryByText(/Couto/)).not.toBeInTheDocument();
	});
});
