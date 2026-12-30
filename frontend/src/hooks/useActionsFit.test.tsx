import { cleanup, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useActionsFit } from "./useActionsFit";

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

/** A row 600px wide, where a letter of a button takes 20px. */
beforeEach(() => {
	vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(600);
	vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(function (
		this: HTMLElement,
	) {
		return (this.textContent ?? "").length * 20;
	});
});

const SHORT = "Outras atividades";
const LONG = "Mostrar encarregados de educação";

function Row({ action, signature }: Readonly<{ action: string; signature?: string }>) {
	const containerRef = useRef<HTMLDivElement>(null);
	const actionsRef = useRef<HTMLDivElement>(null);
	const fits = useActionsFit({
		enabled: true,
		containerRef,
		besideWidth: () => 100,
		actionsRef,
		signature,
	});
	return (
		<div ref={containerRef}>
			{fits ? <div ref={actionsRef}>{action}</div> : <button type="button">Mais ações</button>}
		</div>
	);
}

describe("useActionsFit", () => {
	it("folds actions wider than the room beside them", () => {
		render(<Row action={LONG} />);

		expect(screen.getByRole("button", { name: "Mais ações" })).toBeInTheDocument();
	});

	it("measures again when the actions change, and shows the ones that fit", () => {
		// Given: a short action that fits, then a long one that does not
		const { rerender } = render(<Row action={SHORT} signature={SHORT} />);
		rerender(<Row action={LONG} signature={LONG} />);
		expect(screen.getByRole("button", { name: "Mais ações" })).toBeInTheDocument();

		// When: the short one comes back
		rerender(<Row action={SHORT} signature={SHORT} />);

		// Then
		expect(screen.getByText(SHORT)).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Mais ações" })).toBeNull();
	});

	it("stays folded when the new actions do not fit either", () => {
		const { rerender } = render(<Row action={LONG} signature={LONG} />);

		rerender(<Row action={`${LONG} do clube`} signature={`${LONG} do clube`} />);

		expect(screen.getByRole("button", { name: "Mais ações" })).toBeInTheDocument();
	});
});
