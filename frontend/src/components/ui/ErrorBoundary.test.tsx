import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ErrorBoundary } from "./ErrorBoundary";

function Boom({ message = "kaboom" }: Readonly<{ message?: string }>): never {
	throw new Error(message);
}

function Fine() {
	return <p>conteúdo normal</p>;
}

function renderBoundary(ui: React.ReactElement) {
	return render(<MemoryRouter>{ui}</MemoryRouter>);
}

beforeEach(() => {
	// React logs every caught render error; keep the test output readable.
	vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

describe("ErrorBoundary", () => {
	it("renders its children when nothing fails", () => {
		renderBoundary(
			<ErrorBoundary>
				<Fine />
			</ErrorBoundary>,
		);

		expect(screen.getByText("conteúdo normal")).toBeInTheDocument();
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
	});

	it("replaces a crashing child with the default notice", () => {
		renderBoundary(
			<ErrorBoundary>
				<Boom />
			</ErrorBoundary>,
		);

		expect(screen.getByRole("alert")).toBeInTheDocument();
		expect(screen.getByRole("heading", { name: "Falhou uma jogada" })).toBeInTheDocument();
	});

	it("reports the error once, with the component stack", () => {
		const onError = vi.fn();
		renderBoundary(
			<ErrorBoundary onError={onError}>
				<Boom message="relatado" />
			</ErrorBoundary>,
		);

		expect(onError).toHaveBeenCalledTimes(1);
		expect(onError.mock.calls[0][0]).toEqual(new Error("relatado"));
		expect(onError.mock.calls[0][1]).toHaveProperty("componentStack");
	});

	it("shows a custom fallback instead of the default", () => {
		renderBoundary(
			<ErrorBoundary fallback={<p>plano B</p>}>
				<Boom />
			</ErrorBoundary>,
		);

		expect(screen.getByText("plano B")).toBeInTheDocument();
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
	});

	it("tries its children again when the reset key changes", () => {
		const { rerender } = renderBoundary(
			<ErrorBoundary resetKey="/a">
				<Boom />
			</ErrorBoundary>,
		);
		expect(screen.getByRole("alert")).toBeInTheDocument();

		rerender(
			<MemoryRouter>
				<ErrorBoundary resetKey="/b">
					<Fine />
				</ErrorBoundary>
			</MemoryRouter>,
		);

		expect(screen.getByText("conteúdo normal")).toBeInTheDocument();
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
	});

	it("stays on the notice while the reset key is unchanged", () => {
		const { rerender } = renderBoundary(
			<ErrorBoundary resetKey="/a">
				<Boom />
			</ErrorBoundary>,
		);

		rerender(
			<MemoryRouter>
				<ErrorBoundary resetKey="/a">
					<Fine />
				</ErrorBoundary>
			</MemoryRouter>,
		);

		expect(screen.getByRole("alert")).toBeInTheDocument();
		expect(screen.queryByText("conteúdo normal")).not.toBeInTheDocument();
	});
});
