import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BulletListField } from "./BulletListField";

afterEach(cleanup);

function Harness({
	initial = [],
	onChange,
}: {
	initial?: string[];
	onChange: (v: string[]) => void;
}) {
	const [value, setValue] = useState(initial);
	return (
		<BulletListField
			label="Rui · Intervalo"
			value={value}
			onChange={(v) => {
				setValue(v);
				onChange(v);
			}}
		/>
	);
}

describe("BulletListField", () => {
	it("adds a task and reports what is typed", async () => {
		const onChange = vi.fn();
		render(<Harness onChange={onChange} />);
		await userEvent.click(screen.getByRole("button", { name: "Adicionar tarefa" }));
		await userEvent.type(screen.getByRole("textbox"), "Água");
		expect(onChange).toHaveBeenLastCalledWith(["Água"]);
	});

	it("edits and removes a task", async () => {
		const onChange = vi.fn();
		render(<Harness initial={["A", "B"]} onChange={onChange} />);
		await userEvent.click(screen.getByRole("button", { name: "Remover tarefa: A" }));
		expect(onChange).toHaveBeenLastCalledWith(["B"]);
		expect(screen.getAllByRole("textbox")).toHaveLength(1);
	});

	it("stops offering to add once the limit is reached", () => {
		render(<BulletListField label="x" value={["a", "b"]} onChange={vi.fn()} maxItems={2} />);
		expect(screen.queryByRole("button", { name: "Adicionar tarefa" })).not.toBeInTheDocument();
	});

	it("names the list for assistive technology", () => {
		render(<BulletListField label="Rui · Intervalo" value={["A"]} onChange={vi.fn()} />);
		expect(screen.getByRole("group", { name: "Rui · Intervalo" })).toBeInTheDocument();
	});
});
