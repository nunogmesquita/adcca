import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PercentToggle } from "./PercentToggle";

afterEach(cleanup);

function Harness({ onChange }: Readonly<{ onChange: (value: string | null) => void }>) {
	const [value, setValue] = useState<string | null>(null);
	return (
		<PercentToggle
			label="Desconto de irmãos"
			value={value}
			onChange={(next) => {
				onChange(next);
				setValue(next);
			}}
		/>
	);
}

describe("PercentToggle", () => {
	it("gives the percentage only while ticked, and brings back what was typed", async () => {
		const onChange = vi.fn();
		render(<Harness onChange={onChange} />);
		const box = screen.getByRole("checkbox", { name: "Desconto de irmãos" });
		expect(screen.queryByLabelText("Desconto de irmãos (%)")).toBeNull();

		await userEvent.click(box);
		await userEvent.type(screen.getByLabelText("Desconto de irmãos (%)"), "15");
		expect(onChange).toHaveBeenLastCalledWith("15");

		await userEvent.click(box);
		expect(onChange).toHaveBeenLastCalledWith(null);
		await userEvent.click(box);
		expect(screen.getByLabelText("Desconto de irmãos (%)")).toHaveValue(15);
	});
});
