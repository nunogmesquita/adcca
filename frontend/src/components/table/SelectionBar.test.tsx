import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PHONE_QUERY } from "@/hooks/useMediaQuery";
import { t } from "@/i18n";
import { SelectionBar } from "./SelectionBar";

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

const action = (key: string) => ({ key, label: key, onSelect: vi.fn() });

function renderBar(actions = [action("Estado"), action("Email"), action("Imprimir")]) {
	const props = { onToggleAll: vi.fn(), onClear: vi.fn() };
	render(<SelectionBar count={2} allSelected={false} actions={actions} {...props} />);
	return props;
}

describe("SelectionBar", () => {
	it("shows how many rows are selected and clears them", async () => {
		// Given
		const user = userEvent.setup();
		const { onClear } = renderBar();
		expect(screen.getByText(t("table.selectedCount", { count: "2" }))).toBeInTheDocument();

		// When
		await user.click(screen.getByRole("button", { name: t("table.clearSelection") }));

		// Then
		expect(onClear).toHaveBeenCalled();
	});

	it("keeps two actions as buttons on phones and folds the rest into a menu", async () => {
		// Given
		stubPhone();
		const user = userEvent.setup();
		const actions = [action("Estado"), action("Email"), action("Imprimir"), action("Exportar")];
		renderBar(actions);
		expect(screen.getByRole("button", { name: "Estado" })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Imprimir" })).toBeNull();

		// When
		await user.click(screen.getByRole("button", { name: t("table.moreActions") }));
		await user.click(screen.getByRole("button", { name: "Imprimir" }));

		// Then
		expect(actions[2]?.onSelect).toHaveBeenCalled();
	});

	it("on wider screens shows a fourth action instead of a menu holding only it", () => {
		// When
		renderBar([action("Estado"), action("Email"), action("Imprimir"), action("Exportar")]);

		// Then
		expect(screen.getByRole("button", { name: "Exportar" })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: t("table.moreActions") })).toBeNull();
	});

	it("selects every row from the phone bar", async () => {
		// Given
		stubPhone();
		const user = userEvent.setup();
		const { onToggleAll } = renderBar();

		// When
		await user.click(screen.getByRole("checkbox", { name: t("table.selectAll") }));

		// Then
		expect(onToggleAll).toHaveBeenCalled();
	});
});
