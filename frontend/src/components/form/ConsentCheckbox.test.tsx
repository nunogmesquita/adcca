import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConsentCheckbox } from "./ConsentCheckbox";
import { REQUIRED_MARK } from "./FormField";

afterEach(cleanup);

afterEach(cleanup);

describe("ConsentCheckbox", () => {
	it("marks a required declaration with an asterisk", () => {
		render(
			<ConsentCheckbox checked={false} onChange={vi.fn()}>
				Aceito
			</ConsentCheckbox>,
		);
		expect(screen.getByText("Aceito").className).toContain(REQUIRED_MARK);
		expect(screen.getByRole("checkbox")).toBeRequired();
	});

	it("leaves an optional declaration unmarked and does not say 'opcional'", () => {
		render(
			<ConsentCheckbox checked={false} onChange={vi.fn()} optional>
				Aceito
			</ConsentCheckbox>,
		);
		expect(screen.getByText("Aceito").className).not.toContain(REQUIRED_MARK);
		expect(screen.queryByText(/opcional/)).toBeNull();
	});
});
