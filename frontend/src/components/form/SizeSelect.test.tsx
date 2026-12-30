import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SizeSelect } from "./SizeSelect";

afterEach(cleanup);

describe("SizeSelect", () => {
	it("offers the sizes, and starts on none", async () => {
		const onChange = vi.fn();
		render(
			<SizeSelect label="Tamanho de Camisola" sizes={["S", "M"]} value="" onChange={onChange} />,
		);

		const select = screen.getByLabelText("Tamanho de Camisola");
		expect([...select.querySelectorAll("option")].map((o) => o.textContent)).toEqual([
			"Tamanho",
			"S",
			"M",
		]);
		await userEvent.selectOptions(select, "M");

		expect(onChange).toHaveBeenCalledWith("M");
	});

	it("can go back to none", async () => {
		const onChange = vi.fn();
		render(<SizeSelect label="Tamanho" sizes={["S", "M"]} value="M" onChange={onChange} />);

		await userEvent.selectOptions(screen.getByLabelText("Tamanho"), "");

		expect(onChange).toHaveBeenCalledWith("");
	});
});
