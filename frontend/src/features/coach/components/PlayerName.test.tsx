import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PlayerName, playerFaces } from "./PlayerName";

afterEach(cleanup);

describe("PlayerName", () => {
	it("shows the photo, the shirt number and the short name", () => {
		const { container } = render(
			<PlayerName
				unknown="Convidado"
				player={{ name: "Ana Maria Reis", jerseyNumber: 7, photoUrl: "/a.jpg" }}
			/>,
		);
		expect(screen.getByText("7 Ana Reis")).toBeInTheDocument();
		expect(container.querySelector("img")).toHaveAttribute("src", "/a.jpg");
	});

	it("shows the initials without a photo, and who an unknown player is", () => {
		render(<PlayerName unknown="Convidado" player={{ name: "Ana Reis", jerseyNumber: null }} />);
		expect(screen.getByText("AR")).toBeInTheDocument();
		cleanup();
		render(<PlayerName unknown="Convidado" player={undefined} />);
		expect(screen.getByText("Convidado")).toBeInTheDocument();
	});

	it("finds players by id", () => {
		const faces = playerFaces([
			{ athleteId: "a", name: "Ana Reis", jerseyNumber: 7, photoUrl: null },
		]);
		expect(faces.get("a")?.name).toBe("Ana Reis");
	});
});
