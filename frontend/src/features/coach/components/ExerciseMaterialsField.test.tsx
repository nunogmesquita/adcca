import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExerciseForm } from "../library/exerciseForm";
import { ExerciseMaterialsField } from "./ExerciseMaterialsField";

afterEach(cleanup);

type Materials = ExerciseForm["materials"];

function Harness({ initial, spy }: { initial: Materials; spy: (m: Materials) => void }) {
	const [value, setValue] = useState(initial);
	return (
		<ExerciseMaterialsField
			value={value}
			onChange={(next) => {
				spy(next);
				setValue(next);
			}}
		/>
	);
}

describe("ExerciseMaterialsField", () => {
	it("offers the club's fixed list and asks how many of each picked item, one by default", async () => {
		const spy = vi.fn();
		render(<Harness initial={[]} spy={spy} />);
		expect(screen.getByRole("button", { name: "Escada de coordenação" })).toBeInTheDocument();
		expect(screen.queryByRole("textbox")).toBeNull();

		await userEvent.click(screen.getByRole("button", { name: "Cones" }));
		expect(spy).toHaveBeenLastCalledWith([{ item: "CONES", quantity: "1" }]);

		const cones = screen.getByRole("textbox", { name: /Cones/ });
		await userEvent.clear(cones);
		await userEvent.type(cones, "5");
		expect(spy).toHaveBeenLastCalledWith([{ item: "CONES", quantity: "5" }]);
	});

	it("keeps the list's order and the quantities already typed, and drops an item unpicked", async () => {
		const spy = vi.fn();
		render(<Harness initial={[{ item: "CONES", quantity: "5" }]} spy={spy} />);
		await userEvent.click(screen.getByRole("button", { name: "Bolas" }));
		expect(spy).toHaveBeenLastCalledWith([
			{ item: "BOLAS", quantity: "1" },
			{ item: "CONES", quantity: "5" },
		]);
		await userEvent.click(screen.getByRole("button", { name: "Cones" }));
		expect(spy).toHaveBeenLastCalledWith([{ item: "BOLAS", quantity: "1" }]);
	});
});
