import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SetRow } from "../calendar/gameForm";
import { SetScoresFields } from "./SetScoresFields";

afterEach(cleanup);

function Harness({ onChange }: { onChange: (v: SetRow[]) => void }) {
	const [value, setValue] = useState<SetRow[]>([]);
	return (
		<SetScoresFields
			value={value}
			onChange={(v) => {
				setValue(v);
				onChange(v);
			}}
		/>
	);
}

describe("SetScoresFields", () => {
	it("starts with three sets and records the points typed, ours first", async () => {
		const spy = vi.fn();
		render(<Harness onChange={spy} />);
		expect(screen.getAllByLabelText(/set · ADCCA/)).toHaveLength(3);
		await userEvent.type(screen.getByLabelText("1.º set · ADCCA"), "25");
		await userEvent.type(screen.getByLabelText("1.º set · Adversário"), "20");
		expect(spy.mock.calls.at(-1)?.[0][0]).toEqual({ pointsFor: "25", pointsAgainst: "20" });
	});

	it("adds sets up to five and takes the last one away", async () => {
		render(<Harness onChange={vi.fn()} />);
		await userEvent.click(screen.getByRole("button", { name: "Adicionar set" }));
		await userEvent.click(screen.getByRole("button", { name: "Adicionar set" }));
		expect(screen.getAllByLabelText(/set · ADCCA/)).toHaveLength(5);
		expect(screen.queryByRole("button", { name: "Adicionar set" })).toBeNull();
		await userEvent.click(screen.getByRole("button", { name: "Tirar o último set" }));
		expect(screen.getAllByLabelText(/set · ADCCA/)).toHaveLength(4);
	});
});
