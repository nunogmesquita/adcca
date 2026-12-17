import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Conquista } from "./conquistas";
import { PalmaresRow } from "./PalmaresRow";

afterEach(cleanup);

const TITLE: Conquista = {
	sport: "futsal",
	tier: "title",
	name: "Campeão Distrital de Iniciados",
	season: "2017/2018",
	honour: "Campeão distrital",
	ageGroup: "Iniciados",
	squad: ["Ana Martins", "Rui Pinheiro"],
};

const WITH_PHOTO: Conquista = {
	...TITLE,
	gallery: [{ src: "/images/palmares/iniciados-2017-2018.jpg", alt: "A equipa de Iniciados" }],
};

const PODIUM: Conquista = {
	sport: "futsal",
	tier: "podium",
	name: "Vice-campeão Distrital de Iniciados",
	season: "2021/2022",
};

describe("PalmaresRow", () => {
	it("shows a title large, with the crest until the team photo comes", () => {
		render(<PalmaresRow result={TITLE} />);

		expect(screen.getByText("2017/2018")).toBeInTheDocument();
		expect(screen.getByText("Título")).toBeInTheDocument();
		expect(screen.getByTestId("palmares-placeholder")).toBeInTheDocument();
	});

	it("shows the rest on one line, without a photo", () => {
		render(<PalmaresRow result={PODIUM} size="compact" />);

		expect(screen.getByRole("button")).toHaveTextContent(
			"2021/2022Vice-campeão Distrital de Iniciados · Pódio",
		);
		expect(screen.queryByTestId("palmares-placeholder")).toBeNull();
	});

	it("opens to the squad", () => {
		render(<PalmaresRow result={TITLE} />);

		fireEvent.click(screen.getByRole("button"));

		expect(screen.getByText("Rui Pinheiro")).toBeVisible();
	});

	it("opens the team photo full size, without opening the row", () => {
		render(<PalmaresRow result={WITH_PHOTO} />);

		fireEvent.click(screen.getByRole("button", { name: "Ver A equipa de Iniciados" }));

		expect(screen.getByRole("dialog")).toBeInTheDocument();
		expect(screen.getByRole("button", { expanded: false, hidden: true })).toBeInTheDocument();
	});

	it("does not show the photo again inside the opened row", () => {
		const { container } = render(<PalmaresRow result={WITH_PHOTO} />);

		fireEvent.click(screen.getByRole("button", { expanded: false }));

		expect(container.querySelectorAll("img")).toHaveLength(1);
		expect(screen.getByText("Rui Pinheiro")).toBeVisible();
	});

	it("gives a compact row a small photo only when there is one", () => {
		render(<PalmaresRow result={{ ...PODIUM, gallery: WITH_PHOTO.gallery }} size="compact" />);

		expect(screen.getByRole("button", { name: "Ver A equipa de Iniciados" })).toBeInTheDocument();
		expect(screen.queryByTestId("palmares-placeholder")).toBeNull();
	});

	it("says what is still missing when there is nothing to show", () => {
		render(<PalmaresRow result={PODIUM} size="compact" />);

		fireEvent.click(screen.getByRole("button"));

		expect(screen.getByText("Fotografias e plantel por acrescentar.")).toBeVisible();
	});
});
