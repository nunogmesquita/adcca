import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TimeoutBanner } from "./TimeoutBanner";

afterEach(cleanup);

describe("TimeoutBanner", () => {
	it("says who asked for it, counts the minute down and plays on with Retomar", async () => {
		const onResume = vi.fn();
		render(<TimeoutBanner teamName="GD Vilar" secondsLeft={47} canResume onResume={onResume} />);
		expect(screen.getByText("Desconto de tempo: GD Vilar")).toBeInTheDocument();
		expect(screen.getByRole("timer")).toHaveTextContent("00:47");
		await userEvent.click(screen.getByRole("button", { name: "Retomar" }));
		expect(onResume).toHaveBeenCalled();
	});

	it("cannot play on from a device that is only watching", () => {
		render(
			<TimeoutBanner teamName="GD Vilar" secondsLeft={0} canResume={false} onResume={vi.fn()} />,
		);
		expect(screen.getByRole("button", { name: "Retomar" })).toBeDisabled();
		expect(screen.getByRole("timer")).toHaveTextContent("00:00");
	});
});
