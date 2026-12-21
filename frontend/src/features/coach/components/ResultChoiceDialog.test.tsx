import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ResultChoiceDialog, typedDiffers } from "./ResultChoiceDialog";

afterEach(cleanup);

describe("ResultChoiceDialog", () => {
	it("offers the live record's score or keeping the typed one", () => {
		const onUseLive = vi.fn();
		const onKeepTyped = vi.fn();
		render(
			<ResultChoiceDialog
				open
				typed={{ us: 5, them: 1 }}
				live={{ us: 4, them: 1 }}
				onUseLive={onUseLive}
				onKeepTyped={onKeepTyped}
			/>,
		);
		expect(screen.getByText(/é diferente do registo ao vivo \(4 – 1\)/)).toBeTruthy();
		fireEvent.click(screen.getByRole("button", { name: "Usar o registo (4 – 1)" }));
		expect(onUseLive).toHaveBeenCalled();
		fireEvent.click(screen.getByRole("button", { name: "Manter o escrito (5 – 1)" }));
		expect(onKeepTyped).toHaveBeenCalled();
	});
});

describe("typedDiffers", () => {
	const result = (goalsFor: number | null, goalsAgainst: number | null) => ({
		goalsFor,
		goalsAgainst,
	});

	it("only asks when a typed result differs from the record", () => {
		expect(typedDiffers({ resultSource: "TYPED", result: result(5, 1) }, { us: 4, them: 1 })).toBe(
			true,
		);
		expect(typedDiffers({ resultSource: "TYPED", result: result(4, 1) }, { us: 4, them: 1 })).toBe(
			false,
		);
		expect(typedDiffers({ resultSource: "LIVE", result: result(5, 1) }, { us: 4, them: 1 })).toBe(
			false,
		);
		expect(
			typedDiffers({ resultSource: null, result: result(null, null) }, { us: 4, them: 1 }),
		).toBe(false);
	});
});
