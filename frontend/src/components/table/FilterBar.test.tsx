import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PHONE_QUERY } from "@/hooks/useMediaQuery";
import { t } from "@/i18n";
import { FilterBar, FilterSelect } from "./FilterBar";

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

function renderBar(hasActiveFilters = false, activeFilterCount = 0) {
	const onClearFilters = vi.fn();
	render(
		<FilterBar
			search=""
			onSearchChange={vi.fn()}
			hasActiveFilters={hasActiveFilters}
			activeFilterCount={activeFilterCount}
			resultCount={12}
			onClearFilters={onClearFilters}
		>
			<FilterSelect label="Modalidade" value="" onChange={vi.fn()} options={[]} />
		</FilterBar>,
	);
	return { onClearFilters };
}

describe("FilterBar", () => {
	it("shows the filters inline on wider screens", () => {
		// When
		renderBar();

		// Then
		expect(screen.getByLabelText("Modalidade")).toBeVisible();
		expect(screen.queryByRole("button", { name: t("filter.toggle") })).toBeNull();
	});

	it("gives the search, the selects and the clear button one height, so they line up", () => {
		// When
		renderBar(true);

		// Then
		expect(screen.getByRole("searchbox")).toHaveClass("form-input");
		expect(screen.getByLabelText("Modalidade")).toHaveClass("form-input");
		expect(screen.getByRole("button", { name: t("filter.clearFilters") })).toHaveClass("h-11");
	});

	it("opens the filters in a sheet on phones", async () => {
		// Given
		stubPhone();
		const user = userEvent.setup();
		renderBar();
		expect(screen.queryByLabelText("Modalidade")).toBeNull();

		// When
		await user.click(screen.getByRole("button", { name: t("filter.toggle") }));

		// Then
		const sheet = screen.getByRole("dialog", { name: t("filter.toggle") });
		expect(sheet).toContainElement(screen.getByLabelText("Modalidade"));
		await user.click(
			screen.getByRole("button", { name: t("filter.showResultsCount", { count: "12" }) }),
		);
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it("keeps to one line on wider screens too, folding filters that don't fit", async () => {
		// Given a bar with less room than the search and the filter need
		const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(300);
		const content = vi.spyOn(Element.prototype, "scrollWidth", "get").mockReturnValue(120);

		// When
		renderBar(true, 1);

		// Then
		expect(screen.queryByLabelText("Modalidade")).toBeNull();
		await userEvent.click(screen.getByRole("button", { name: /Filtros/ }));
		expect(screen.getByLabelText("Modalidade")).toBeVisible();
		width.mockRestore();
		content.mockRestore();
	});

	it("counts the active filters on the phone toggle", () => {
		// Given
		stubPhone();

		// When
		renderBar(true, 2);

		// Then
		expect(screen.getByRole("button", { name: /Filtros\s*,\s*2/ })).toBeInTheDocument();
	});

	it("has no toggle when there are no filters besides search", () => {
		// Given
		stubPhone();

		// When
		render(
			<FilterBar
				search=""
				onSearchChange={vi.fn()}
				hasActiveFilters={false}
				onClearFilters={vi.fn()}
			/>,
		);

		// Then
		expect(screen.queryByRole("button", { name: t("filter.toggle") })).toBeNull();
	});

	it("clears the filters when any is active", async () => {
		// Given
		const user = userEvent.setup();
		const { onClearFilters } = renderBar(true);

		// When
		await user.click(screen.getByRole("button", { name: t("filter.clearFilters") }));

		// Then
		expect(onClearFilters).toHaveBeenCalled();
	});
});
