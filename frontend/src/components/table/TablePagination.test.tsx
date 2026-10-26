import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { TablePaginationFooter, useTablePagination } from "./TablePagination";

afterEach(() => {
	cleanup();
});

// Minimal harness to exercise the hook + footer together
function PaginationHarness({ total }: { total: number }) {
	const { visibleCount, pageSize, onPageSizeChange, loadMore } = useTablePagination(total);
	return (
		<>
			<span data-testid="visible">{visibleCount}</span>
			<TablePaginationFooter
				visibleCount={visibleCount}
				total={total}
				pageSize={pageSize}
				onLoadMore={loadMore}
				onPageSizeChange={onPageSizeChange}
			/>
		</>
	);
}

describe("useTablePagination + TablePaginationFooter", () => {
	it("should default to showing 20 entries", () => {
		// Given / When
		render(<PaginationHarness total={100} />);

		// Then
		expect(screen.getByTestId("visible").textContent).toBe("20");
		expect(screen.getByText("20 por página")).toBeInTheDocument();
	});

	it("should show Carregar mais button when there are more rows", () => {
		// Given / When
		render(<PaginationHarness total={50} />);

		// Then
		expect(screen.getByRole("button", { name: /Carregar mais/ })).toBeInTheDocument();
	});

	it("should not show Carregar mais button when all rows are visible", () => {
		// Given / When
		render(<PaginationHarness total={10} />);

		// Then
		expect(screen.queryByRole("button", { name: /Carregar mais/ })).not.toBeInTheDocument();
	});

	it("should load more rows when Carregar mais is clicked", async () => {
		// Given
		const user = userEvent.setup();
		render(<PaginationHarness total={50} />);

		// When
		await user.click(screen.getByRole("button", { name: /Carregar mais/ }));

		// Then
		expect(screen.getByTestId("visible").textContent).toBe("40");
	});

	it("should not exceed total when loading more", async () => {
		// Given
		const user = userEvent.setup();
		render(<PaginationHarness total={25} />);

		// When
		await user.click(screen.getByRole("button", { name: /Carregar mais/ }));

		// Then
		expect(screen.getByTestId("visible").textContent).toBe("25");
		expect(screen.queryByRole("button", { name: /Carregar mais/ })).not.toBeInTheDocument();
	});

	it("should show correct remaining count on Carregar mais button", () => {
		// Given / When
		render(<PaginationHarness total={25} />);

		// Then — 25 total, 20 visible, 5 remaining
		expect(screen.getByRole("button", { name: "Carregar mais (5)" })).toBeInTheDocument();
	});

	it("should display visible count and total", () => {
		// Given / When
		render(<PaginationHarness total={100} />);

		// Then
		expect(screen.getByText("20 de 100")).toBeInTheDocument();
	});

	it("should reset visible count when page size is changed", async () => {
		// Given
		const user = userEvent.setup();
		render(<PaginationHarness total={200} />);
		await user.click(screen.getByRole("button", { name: /Carregar mais/ }));
		expect(screen.getByTestId("visible").textContent).toBe("40");

		// When
		await user.selectOptions(screen.getByRole("combobox"), "50");

		// Then
		expect(screen.getByTestId("visible").textContent).toBe("50");
	});

	it("should load in increments of the selected page size", async () => {
		// Given
		const user = userEvent.setup();
		render(<PaginationHarness total={200} />);
		await user.selectOptions(screen.getByRole("combobox"), "50");

		// When
		await user.click(screen.getByRole("button", { name: /Carregar mais/ }));

		// Then
		expect(screen.getByTestId("visible").textContent).toBe("100");
	});

	it("should offer 20, 50 and 100 page size options", () => {
		// Given / When
		render(<PaginationHarness total={200} />);

		// Then
		const select = screen.getByRole("combobox");
		const options = Array.from(select.querySelectorAll("option")).map((o) => o.value);
		expect(options).toEqual(["20", "50", "100"]);
	});
});

describe("TablePaginationFooter compact", () => {
	const noop = () => {};

	it("shows only a load-more button while rows remain", () => {
		// When
		render(
			<TablePaginationFooter
				compact
				visibleCount={20}
				total={30}
				pageSize={20}
				onLoadMore={noop}
				onPageSizeChange={noop}
			/>,
		);

		// Then
		expect(screen.getByRole("button")).toBeInTheDocument();
		expect(screen.queryByRole("combobox")).toBeNull();
	});

	it("shows nothing once every row is listed", () => {
		// When
		const { container } = render(
			<TablePaginationFooter
				compact
				visibleCount={5}
				total={5}
				pageSize={20}
				onLoadMore={noop}
				onPageSizeChange={noop}
			/>,
		);

		// Then
		expect(container).toBeEmptyDOMElement();
	});
});
