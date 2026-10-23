import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MultiActivityDiscountNote } from "./MultiActivityDiscountNote";

const mocks = vi.hoisted(() => ({ useSchedulesContent: vi.fn() }));
vi.mock("@/hooks/useSchedulesContent", () => ({ useSchedulesContent: mocks.useSchedulesContent }));

afterEach(cleanup);

function content(multiActivityDiscount: number, loading = false) {
	mocks.useSchedulesContent.mockReturnValue({
		content: { siblingDiscount: 0, multiActivityDiscount, infoItems: [] },
		loading,
	});
}

describe("MultiActivityDiscountNote", () => {
	it("says the discount is for more than one activity, with the admin's percentage", () => {
		content(15);
		render(<MultiActivityDiscountNote />);
		expect(screen.getByRole("status")).toHaveTextContent(
			"Desconto de 15% para atletas inscritos em mais do que uma atividade.",
		);
	});

	it("shows nothing while the percentage is still loading", () => {
		content(20, true);
		render(<MultiActivityDiscountNote />);
		expect(screen.queryByRole("status")).toBeNull();
	});

	it("shows nothing when there is no discount", () => {
		content(0);
		render(<MultiActivityDiscountNote />);
		expect(screen.queryByRole("status")).toBeNull();
	});
});
