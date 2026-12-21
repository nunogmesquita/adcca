import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LoadInfoTip } from "./LoadInfoTip";

afterEach(cleanup);

describe("LoadInfoTip", () => {
	it("explains the load and how it is worked out", () => {
		render(<LoadInfoTip />);
		fireEvent.click(screen.getByRole("button"));
		expect(screen.getByText(/esforço \(0 a 10\) × minutos treinados/)).toBeTruthy();
		expect(screen.getByText(/420/)).toBeTruthy();
	});
});
