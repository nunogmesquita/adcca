import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DataTable } from "@/components/table/DataTable";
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
		{ wrapper: MemoryRouter },
	);
	return { onCreate, onConfig };
}

/** A list with a button that says what a click shows next, in a longer text the second time. */
function GuardiansPage() {
	const [campOnly, setCampOnly] = useState(false);
	const label = campOnly ? "Todos os encarregados do clube" : "Outras atividades";
	const toggle = () => setCampOnly(!campOnly);
	return (
		<AdminListPage
			title="Encarregados de educação"
			subtitle=""
			actions={
				<button type="button" onClick={toggle}>
					{label}
				</button>
			}
			menuActions={[{ key: "campOnly", label, onSelect: toggle }]}
		>
			<p>lista</p>
		</AdminListPage>
	);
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

	it("takes a button back out of the menu when it returns to a text that fits", async () => {
		// Given: a header where the club's button fits, and the one for camps does not
		vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(600);
		vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(function (
			this: HTMLElement,
		) {
			return this.textContent?.includes("Todos os encarregados do clube") ? 700 : 400;
		});
		const user = userEvent.setup();
		render(<GuardiansPage />, { wrapper: MemoryRouter });

		// When: to the camps and back, the second time through the menu
		await user.click(screen.getByRole("button", { name: "Outras atividades" }));
		await user.click(screen.getByRole("button", { name: t("table.moreActions") }));
		await user.click(screen.getByRole("button", { name: "Todos os encarregados do clube" }));

		// Then
		expect(screen.getByRole("button", { name: "Outras atividades" })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: t("table.moreActions") })).toBeNull();
		vi.restoreAllMocks();
	});

	it("puts a compact create button and one menu in the header on phones", async () => {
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
			{ wrapper: MemoryRouter },
		);

		// Then
		expect(screen.queryByRole("button")).toBeNull();
	});

	it("on phones takes the list's tools into its menu and shows the count", async () => {
		// Given
		stubPhone();
		const user = userEvent.setup();
		render(
			<AdminListPage title="Equipamentos" subtitle="Encomendas" menuActions={[]}>
				<DataTable
					columns={[{ key: "name", label: "Nome" }]}
					rows={[{ id: "1", name: "Ana" }]}
					renderCell={(row) => row.name}
					sortField="name"
					sortDir="asc"
					onSort={vi.fn()}
					onRowClick={vi.fn()}
					exportTitle="x"
					exportColumns={[]}
					exportData={[]}
					entityLabel="encomendas"
				/>
			</AdminListPage>,
			{ wrapper: MemoryRouter },
		);
		expect(screen.getByText(t("table.resultCountOne"))).toBeInTheDocument();
		expect(screen.queryByText("Encomendas")).toBeNull();

		// When
		await user.click(screen.getByRole("button", { name: t("table.moreActions") }));

		// Then
		expect(screen.getByRole("button", { name: t("table.sortBy") })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: t("table.print") })).toBeInTheDocument();
	});
});
