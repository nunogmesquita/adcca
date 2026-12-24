import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ArticleImage } from "./ArticleImage";

afterEach(cleanup);

it("falls back to the club crest when the photo is missing or doesn't load", () => {
	const { container } = render(<ArticleImage src="https://x/foto.jpg" alt="Gorro" />);
	fireEvent.error(screen.getByRole("img", { name: "Gorro" }));
	expect(screen.queryByRole("img", { name: "Gorro" })).not.toBeInTheDocument();
	expect(container.querySelector("img")?.getAttribute("src")).toContain("logo-adcca");
});
