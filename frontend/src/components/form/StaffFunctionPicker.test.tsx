import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { StaffFunctionEntry } from "@/api/coachTeams";
import { StaffFunctionPicker, staffFunctionsProblem } from "./StaffFunctionPicker";

afterEach(cleanup);

function Harness({
	initial = [],
	onChange,
}: {
	initial?: StaffFunctionEntry[];
	onChange: (v: StaffFunctionEntry[]) => void;
}) {
	const [value, setValue] = useState(initial);
	return (
		<StaffFunctionPicker
			value={value}
			onChange={(v) => {
				setValue(v);
				onChange(v);
			}}
		/>
	);
}

describe("StaffFunctionPicker", () => {
	it("offers only the given options, with its own heading and hint", () => {
		render(
			<StaffFunctionPicker
				value={[]}
				onChange={() => {}}
				options={["DELEGADO", "ENFERMEIRO"]}
				legend="Funções do staff"
				hint="Escolha as funções."
			/>,
		);

		expect(screen.getAllByRole("checkbox").map((c) => c.closest("label")?.textContent)).toEqual([
			"Delegado",
			"Enfermeiro",
		]);
		expect(screen.getByText("Funções do staff")).toBeInTheDocument();
		expect(screen.getByText("Escolha as funções.")).toBeInTheDocument();
	});

	it("changes under the mouse only the functions not chosen yet", () => {
		render(<Harness initial={[{ function: "ANALISTA", label: null }]} onChange={() => {}} />);

		const look = (name: string) => screen.getByRole("checkbox", { name }).nextElementSibling;
		expect(look("Treinador adjunto")).toHaveClass("hover:bg-surface-dim");
		expect(look("Analista")).toHaveClass("bg-navy-fill");
		expect(look("Analista")?.className).not.toContain("hover:");
	});

	it("lets a person hold several functions", async () => {
		const onChange = vi.fn();
		render(<Harness onChange={onChange} />);
		await userEvent.click(screen.getByRole("checkbox", { name: "Treinador adjunto" }));
		await userEvent.click(screen.getByLabelText("Analista"));
		expect(onChange).toHaveBeenLastCalledWith([
			{ function: "TREINADOR_ADJUNTO", label: null },
			{ function: "ANALISTA", label: null },
		]);
	});

	it("unticks a function", async () => {
		const onChange = vi.fn();
		render(<Harness initial={[{ function: "DELEGADO", label: null }]} onChange={onChange} />);
		await userEvent.click(screen.getByRole("checkbox", { name: "Delegado" }));
		expect(onChange).toHaveBeenLastCalledWith([]);
	});

	it("asks for a name only when 'Outro' is chosen", async () => {
		const onChange = vi.fn();
		render(<Harness onChange={onChange} />);
		expect(screen.queryByLabelText("Nome da função")).not.toBeInTheDocument();
		await userEvent.click(screen.getByRole("checkbox", { name: "Outro" }));
		await userEvent.type(screen.getByLabelText("Nome da função"), "Scout");
		expect(onChange).toHaveBeenLastCalledWith([{ function: "OUTRO", label: "Scout" }]);
	});
});

describe("staffFunctionsProblem", () => {
	it("needs at least one function", () => {
		expect(staffFunctionsProblem([])).toBe("Escolha pelo menos uma função.");
	});

	it("needs a name for 'Outro'", () => {
		expect(staffFunctionsProblem([{ function: "OUTRO", label: " " }])).toBe(
			'Indique o nome da função "Outro".',
		);
	});

	it("accepts a normal choice", () => {
		expect(staffFunctionsProblem([{ function: "DELEGADO", label: null }])).toBeNull();
	});
});
