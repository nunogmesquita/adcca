import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RepeatWeekly, repeatProblem } from "./RepeatWeekly";

afterEach(cleanup);

describe("RepeatWeekly", () => {
	it("asks until when once it repeats", async () => {
		const onChange = vi.fn();
		const once = { on: false, until: "2027-06-30" };
		const { rerender } = render(
			<RepeatWeekly repeat={once} date="2027-01-05" onChange={onChange} />,
		);
		expect(screen.queryByLabelText(/^Até/)).toBeNull();

		await userEvent.click(screen.getByLabelText("Repetir todas as semanas"));
		expect(onChange).toHaveBeenCalledWith({ ...once, on: true });

		rerender(<RepeatWeekly repeat={{ ...once, on: true }} date="2027-01-05" onChange={onChange} />);
		expect(screen.getByLabelText(/^Até/)).toHaveValue("2027-06-30");
	});

	it("says when the last day comes before the first", () => {
		render(
			<RepeatWeekly
				repeat={{ on: true, until: "2027-01-04" }}
				date="2027-01-05"
				onChange={vi.fn()}
			/>,
		);

		expect(screen.getByRole("alert")).toBeInTheDocument();
	});

	it("needs a last day only when it repeats", () => {
		expect(repeatProblem({ on: false, until: "" }, "2027-01-05")).toBeNull();
		expect(repeatProblem({ on: true, until: "" }, "2027-01-05")).toBe("missing");
		expect(repeatProblem({ on: true, until: "2027-01-04" }, "2027-01-05")).toBe("before");
		expect(repeatProblem({ on: true, until: "2027-01-05" }, "2027-01-05")).toBeNull();
	});
});
