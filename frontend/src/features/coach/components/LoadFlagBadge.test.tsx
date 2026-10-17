import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LoadFlagBadge } from "./LoadFlagBadge";

afterEach(cleanup);

describe("LoadFlagBadge", () => {
	it.each([
		["OK", "Carga normal"],
		["HIGH", "Carga alta"],
		["LOW", "Carga baixa"],
		["UNKNOWN", "Sem carga recente"],
	] as const)("says %s in words", (flag, text) => {
		render(<LoadFlagBadge flag={flag} />);
		expect(screen.getByText(text)).toBeInTheDocument();
	});
});
