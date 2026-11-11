import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SuccessToast, showSuccess } from "./SuccessToast";

afterEach(() => {
	cleanup();
	vi.useRealTimers();
});

describe("SuccessToast", () => {
	it("confirms a save and goes away on its own", () => {
		vi.useFakeTimers();
		render(<SuccessToast />);

		act(() => showSuccess());
		expect(screen.getByRole("status")).toHaveTextContent("Alterações guardadas");

		act(() => vi.advanceTimersByTime(3000));
		expect(screen.queryByRole("status")).toBeNull();
	});

	it("shows a custom message", () => {
		render(<SuccessToast />);

		act(() => showSuccess("Documento enviado"));
		expect(screen.getByRole("status")).toHaveTextContent("Documento enviado");
	});
});
