import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "@/i18n";
import { FilterBar, FilterSelect } from "./FilterBar";

afterEach(() => cleanup());

function renderBar(hasActiveFilters = false) {
	const onClearFilters = vi.fn();
	render(
		<FilterBar
			search=""
			onSearchChange={vi.fn()}
			hasActiveFilters={hasActiveFilters}
			onClearFilters={onClearFilters}
		>
			<FilterSelect label="Modalidade" value="" onChange={vi.fn()} options={[]} />
		</FilterBar>,
	);
	return { onClearFilters };
}

describe("FilterBar", () => {
	it("folds the filters behind a toggle that opens them", async () => {
		// Given
		const user = userEvent.setup();
		renderBar();
		const toggle = screen.getByRole("button", { name: t("filter.toggle") });
		const filters = screen.getByLabelText("Modalidade").closest("div.w-full");
		expect(toggle).toHaveAttribute("aria-expanded", "false");
		expect(filters).toHaveClass("hidden");

		// When
		await user.click(toggle);

		// Then
		expect(toggle).toHaveAttribute("aria-expanded", "true");
		expect(filters).not.toHaveClass("hidden");
	});

	it("has no toggle when there are no filters besides search", () => {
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
