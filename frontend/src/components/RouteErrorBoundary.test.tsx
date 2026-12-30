import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClientErrorReporter } from "@/utils/clientErrors";
import { RouteErrorBoundary } from "./RouteErrorBoundary";

function Boom(): never {
	throw new Error("page exploded");
}

function renderApp(reporter: ClientErrorReporter) {
	return render(
		<MemoryRouter initialEntries={["/quebrada"]}>
			<RouteErrorBoundary reporter={reporter}>
				<Routes>
					<Route path="/quebrada" element={<Boom />} />
					<Route path="/boa" element={<p>página boa</p>} />
				</Routes>
			</RouteErrorBoundary>
			<Link to="/boa">ir para a boa</Link>
		</MemoryRouter>,
	);
}

beforeEach(() => {
	vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

describe("RouteErrorBoundary", () => {
	it("reports a crashing page as a boundary error and shows the notice", () => {
		const reporter = { report: vi.fn() };
		renderApp(reporter);

		expect(screen.getByRole("alert")).toBeInTheDocument();
		expect(reporter.report).toHaveBeenCalledTimes(1);
		expect(reporter.report).toHaveBeenCalledWith(new Error("page exploded"), "boundary");
	});

	it("recovers when the visitor navigates to another route", async () => {
		renderApp({ report: vi.fn() });
		expect(screen.getByRole("alert")).toBeInTheDocument();

		await userEvent.click(screen.getByRole("link", { name: "ir para a boa" }));

		expect(screen.getByText("página boa")).toBeInTheDocument();
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
	});
});
