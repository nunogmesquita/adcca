import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { atStakeItems, DeleteGameConfirm } from "./DeleteGameConfirm";

afterEach(cleanup);

const none = { calledUp: 0, liveEvents: 0, efforts: 0, media: 0, any: false };

describe("DeleteGameConfirm", () => {
	it("asks once for a game nobody has worked on", async () => {
		const onConfirm = vi.fn();
		render(
			<DeleteGameConfirm
				loadAtStake={() => Promise.resolve(none)}
				onConfirm={onConfirm}
				onCancel={vi.fn()}
			/>,
		);
		await userEvent.click(await screen.findByRole("button", { name: "Apagar jogo" }));
		expect(onConfirm).toHaveBeenCalled();
	});

	it("asks for the word typed when the game already has a live log", async () => {
		render(
			<DeleteGameConfirm
				loadAtStake={() => Promise.resolve({ ...none, liveEvents: 40, any: true })}
				onConfirm={vi.fn()}
				onCancel={vi.fn()}
			/>,
		);
		expect(await screen.findByText(/40 registos do jogo ao vivo/)).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Apagar jogo" })).toBeDisabled();
	});

	it("names everything that would go", () => {
		expect(atStakeItems({ calledUp: 12, liveEvents: 0, efforts: 3, media: 1, any: true })).toEqual([
			"convocatória com 12 atletas",
			"3 registos de esforço",
			"1 vídeos ou ligações",
		]);
	});
});
