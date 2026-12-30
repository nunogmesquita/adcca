import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ResultChoiceDialog, typedDiffers } from "./ResultChoiceDialog";

const choice = vi.hoisted(() => ({ handResultToLive: vi.fn() }));
vi.mock("../live/resultChoice", () => choice);

beforeEach(() => {
	choice.handResultToLive.mockReset().mockResolvedValue(true);
});
afterEach(cleanup);

function show() {
	const onLiveUsed = vi.fn().mockResolvedValue(undefined);
	const onClose = vi.fn();
	render(
		<ResultChoiceDialog
			teamId="t1"
			eventId="e1"
			typed={{ goalsFor: 5, goalsAgainst: 1 }}
			live={{ us: 4, them: 1 }}
			onLiveUsed={onLiveUsed}
			onClose={onClose}
		/>,
	);
	return { onLiveUsed, onClose };
}

describe("ResultChoiceDialog", () => {
	it("gives the game the live record's result", async () => {
		const { onLiveUsed, onClose } = show();
		expect(screen.getByText(/é diferente do registo ao vivo \(4 – 1\)/)).toBeInTheDocument();

		await userEvent.click(screen.getByRole("button", { name: "Usar o registo (4 – 1)" }));

		await waitFor(() => expect(onClose).toHaveBeenCalled());
		expect(choice.handResultToLive).toHaveBeenCalledWith("t1", "e1");
		expect(onLiveUsed).toHaveBeenCalled();
	});

	it("keeps the typed result without asking the server", async () => {
		const { onClose } = show();

		await userEvent.click(screen.getByRole("button", { name: "Manter o escrito (5 – 1)" }));

		expect(onClose).toHaveBeenCalled();
		expect(choice.handResultToLive).not.toHaveBeenCalled();
	});

	it("stays open and says why when the result could not be changed", async () => {
		choice.handResultToLive.mockRejectedValue(new Error("O jogo está fechado."));
		const { onClose } = show();

		await userEvent.click(screen.getByRole("button", { name: "Usar o registo (4 – 1)" }));

		expect(await screen.findByRole("alert")).toHaveTextContent("O jogo está fechado.");
		expect(onClose).not.toHaveBeenCalled();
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
