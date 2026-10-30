import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EditionsLoadState } from "./EditionsLoadState";

afterEach(cleanup);

describe("EditionsLoadState", () => {
	it("only says it is loading", () => {
		render(<EditionsLoadState status="loading" onRetry={vi.fn()} />);

		expect(screen.getByText("A carregar...")).toBeInTheDocument();
		expect(screen.queryByRole("button")).toBeNull();
	});

	it("reports a failure and offers a retry", async () => {
		const onRetry = vi.fn();
		render(<EditionsLoadState status="error" onRetry={onRetry} />);

		expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível carregar estes dados.");
		await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
		expect(onRetry).toHaveBeenCalledOnce();
	});
});
