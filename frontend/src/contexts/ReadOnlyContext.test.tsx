import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PanelBaseProvider, ReadOnlyProvider, usePanelBase } from "./ReadOnlyContext";

afterEach(() => {
	cleanup();
});

function Base() {
	return <p>{usePanelBase()}</p>;
}

describe("usePanelBase", () => {
	it("is the admin panel by default", () => {
		render(<Base />);

		expect(screen.getByText("/admin")).toBeInTheDocument();
	});

	it("is the coach panel inside it, even where the page is editable", () => {
		render(
			<PanelBaseProvider base="/treinador">
				<ReadOnlyProvider readOnly={false}>
					<Base />
				</ReadOnlyProvider>
			</PanelBaseProvider>,
		);

		expect(screen.getByText("/treinador")).toBeInTheDocument();
	});

	it("does not follow read-only on its own", () => {
		render(
			<ReadOnlyProvider readOnly={true}>
				<Base />
			</ReadOnlyProvider>,
		);

		expect(screen.getByText("/admin")).toBeInTheDocument();
	});
});
