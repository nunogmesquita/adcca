import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SocialLogo } from "./SocialLogo";

afterEach(cleanup);

describe("SocialLogo", () => {
	it.each(["Facebook", "Instagram", "YouTube"] as const)(
		"draws %s, hidden from readers",
		(network) => {
			const { container } = render(<SocialLogo network={network} />);

			const logo = container.querySelector("svg");
			expect(logo).toHaveAttribute("aria-hidden", "true");
			expect(logo).toHaveAttribute("fill", "currentColor");
			expect(logo?.querySelector("path")?.getAttribute("d")).toBeTruthy();
		},
	);
});
