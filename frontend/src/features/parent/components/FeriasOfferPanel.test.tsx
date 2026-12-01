import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FeriasOfferPanel } from "./FeriasOfferPanel";

const api = vi.hoisted(() => ({ answerFeriasOffer: vi.fn() }));
vi.mock("@/api/parentPortal", () => api);

const offer = { id: "o1", days: ["2026-12-21", "2026-12-22"], expiresAt: "2026-12-19T18:00:00Z" };

describe("FeriasOfferPanel", () => {
	afterEach(cleanup);

	it("accepts the days left ticked; the others are refused", async () => {
		const user = userEvent.setup();
		const onAnswered = vi.fn();
		api.answerFeriasOffer.mockResolvedValue([]);
		render(<FeriasOfferPanel childName="Pedro" offer={offer} onAnswered={onAnswered} />);

		const [, second] = screen.getAllByRole("checkbox");
		await user.click(second as HTMLElement);
		await user.click(screen.getByRole("button", { name: "Confirmar 1 dia(s)" }));

		await waitFor(() => expect(onAnswered).toHaveBeenCalled());
		expect(api.answerFeriasOffer).toHaveBeenCalledWith("o1", ["2026-12-21"]);
	});

	it("refuses every day when none is ticked, once the parent confirms", async () => {
		const user = userEvent.setup();
		api.answerFeriasOffer.mockResolvedValue([]);
		render(<FeriasOfferPanel childName="Pedro" offer={offer} onAnswered={vi.fn()} />);

		for (const box of screen.getAllByRole("checkbox")) await user.click(box);
		await user.click(screen.getByRole("button", { name: "Não quero estes dias" }));
		expect(api.answerFeriasOffer).not.toHaveBeenCalled();

		const dialog = await screen.findByRole("dialog");
		await user.click(within(dialog).getByRole("button", { name: "Não quero estes dias" }));

		await waitFor(() => expect(api.answerFeriasOffer).toHaveBeenCalledWith("o1", []));
	});
});
