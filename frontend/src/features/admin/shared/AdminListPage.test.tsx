import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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
