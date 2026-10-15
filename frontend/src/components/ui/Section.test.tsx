import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Section } from "./Section";

afterEach(() => {
	cleanup();
});

describe("Section", () => {
	it("is a region named by its heading", () => {
		render(
			<Section title="Modalidades" intro="Seis maneiras de mexer.">
				<p>conteúdo</p>
			</Section>,
		);

		const region = screen.getByRole("region", { name: "Modalidades" });
		expect(region).toHaveTextContent("Seis maneiras de mexer.");
		expect(region).toHaveTextContent("conteúdo");
	});

	it("renders without a heading when none is given", () => {
		render(
			<Section tone="dim">
				<p>só conteúdo</p>
			</Section>,
		);

		expect(screen.queryByRole("heading")).toBeNull();
		expect(screen.getByText("só conteúdo")).toBeInTheDocument();
	});
});
