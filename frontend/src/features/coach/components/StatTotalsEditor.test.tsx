import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LiveEvent } from "../live/liveGame";
import { statsOf } from "../live/liveStats";
import { StatTotalsEditor } from "./StatTotalsEditor";

afterEach(cleanup);

const shot = {
	id: "s1",
	half: 1,
	second: 10,
	seq: 1,
	team: "US",
	type: "SHOT",
	outcome: "FORA",
	athleteId: null,
	athleteInId: null,
	details: null,
	recordedAt: "2026-12-20T15:00:00Z",
} as LiveEvent;

describe("StatTotalsEditor", () => {
	it("keeps a typed total as a correction, and repor brings the recorded one back", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(
			<StatTotalsEditor
				recorded={statsOf([shot])}
				overrides={{ "THEM.FOULS": 4 }}
				teamName="ADCCA"
				opponent="Rivais"
				onSave={onSave}
			/>,
		);
		const shots = screen.getByLabelText("Remates, ADCCA") as HTMLInputElement;
		expect(shots.value).toBe("1");
		fireEvent.change(shots, { target: { value: "9" } });
		fireEvent.click(screen.getByRole("button", { name: "Repor o registado (0)" }));
		fireEvent.click(screen.getByRole("button", { name: "Guardar totais" }));
		await waitFor(() => expect(onSave).toHaveBeenCalledWith({ "US.SHOTS": 9 }));
		expect(await screen.findByText("Totais guardados")).toBeTruthy();
	});
});
