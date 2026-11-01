import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RatingChoice } from "./RatingChoice";

afterEach(cleanup);

const options = [
	{ value: "SIM", label: "Sim" },
	{ value: "NAO", label: "Não" },
];

describe("RatingChoice", () => {
	it("picks an answer, and tapping it again clears it", async () => {
		const onChange = vi.fn();
		render(<RatingChoice label="Passe" options={options} value="SIM" onChange={onChange} />);
		await userEvent.click(screen.getByRole("button", { name: "Não" }));
		expect(onChange).toHaveBeenCalledWith("NAO");
		await userEvent.click(screen.getByRole("button", { name: "Sim" }));
		expect(onChange).toHaveBeenCalledWith(null);
	});
});
