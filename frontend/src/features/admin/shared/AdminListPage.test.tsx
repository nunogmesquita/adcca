import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PHONE_QUERY } from "@/hooks/useMediaQuery";
import { t } from "@/i18n";
import { AdminListPage } from "./AdminListPage";

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

function stubPhone() {
	vi.stubGlobal("matchMedia", (query: string) => ({
		matches: query === PHONE_QUERY,
		addEventListener: () => {},
		removeEventListener: () => {},
	}));
}

function renderPage(onCreate = vi.fn(), onConfig = vi.fn()) {
	render(
		<AdminListPage
			title="Equipamentos"
			subtitle="Encomendas"
			createLabel="Nova encomenda"
			onCreate={onCreate}
			actions={<button type="button">Configurar</button>}
			menuActions={[{ key: "config", label: "Configurar", onSelect: onConfig }]}
		>
			<p>lista</p>
		</AdminListPage>,
	);
	return { onCreate, onConfig };
}

describe("AdminListPage", () => {
	it("shows the actions and the create button in the header on wider screens", () => {
		// When
		renderPage();

		// Then
		expect(screen.getByRole("button", { name: "Configurar" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Nova encomenda" })).toHaveTextContent(
			"Nova encomenda",
		);
		expect(screen.queryByRole("button", { name: t("table.moreActions") })).toBeNull();
	});

	it("floats the create button and folds the actions into a menu on phones", async () => {
		// Given
		stubPhone();
		const user = userEvent.setup();
		const { onCreate, onConfig } = renderPage();

		// When
		await user.click(screen.getByRole("button", { name: "Nova encomenda" }));
		await user.click(screen.getByRole("button", { name: t("table.moreActions") }));
		await user.click(screen.getByRole("button", { name: "Configurar" }));

		// Then
		expect(onCreate).toHaveBeenCalled();
		expect(onConfig).toHaveBeenCalled();
	});

	it("hides creating and actions when read-only", () => {
		// Given
		stubPhone();

		// When
		render(
			<AdminListPage title="Atletas" subtitle="" createLabel="Novo" onCreate={vi.fn()} readOnly>
				<p>lista</p>
			</AdminListPage>,
		);

		// Then
		expect(screen.queryByRole("button")).toBeNull();
	});
});
