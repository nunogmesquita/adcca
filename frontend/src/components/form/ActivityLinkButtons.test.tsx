import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ActivityLinkButtons } from "./ActivityLinkButtons";

const LOOK = { icon: null, className: "", buttonClassName: "" };

it("offers one button per activity, with what it does and where it goes", () => {
	render(
		<ActivityLinkButtons
			{...LOOK}
			links={[{ sport: "Futsal", level: "Benjamins", link: "https://example.com/a" }]}
			title="Grupos"
			description="Um por atividade."
			action="Entrar"
		/>,
	);
	expect(screen.getByRole("heading", { name: "Grupos" })).toBeInTheDocument();
	expect(screen.getByText("Um por atividade.")).toBeInTheDocument();
	expect(screen.getByRole("link", { name: "Entrar: Futsal — Benjamins" })).toHaveAttribute(
		"href",
		"https://example.com/a",
	);
});
