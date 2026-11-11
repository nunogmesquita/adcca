import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LoadError } from "./LoadError";
import { LoadingState } from "./LoadingState";

afterEach(() => {
	cleanup();
});

describe("LoadError", () => {
	it("announces the failure and retries on request", () => {
		const onRetry = vi.fn();
		render(<LoadError message="Não foi possível carregar as faturas." onRetry={onRetry} />);

		expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível carregar as faturas.");
		fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
		expect(onRetry).toHaveBeenCalledOnce();
	});

	it("has no retry button without a handler", () => {
		render(<LoadError />);

		expect(screen.queryByRole("button")).toBeNull();
	});
});

describe("LoadingState", () => {
	it("draws placeholder lines and tells screen readers it is loading", () => {
		const { container } = render(<LoadingState rows={4} />);

		expect(screen.getByRole("status")).toHaveTextContent("A carregar...");
		expect(container.querySelectorAll("[aria-hidden='true']")).toHaveLength(4);
	});
});
