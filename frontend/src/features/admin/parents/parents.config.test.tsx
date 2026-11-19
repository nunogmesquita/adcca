import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Gender } from "@/api/coaches";
import type { ParentListItem } from "@/api/parents";
import { renderParentCell } from "./parents.config";

const parent = {
	id: "par-1",
	name: "Ana Ferreira",
	deletedAt: null,
} as ParentListItem;

function renderName(genders: Map<string, Gender | null>) {
	render(<>{renderParentCell(parent, "name", genders)}</>);
}

describe("renderParentCell name badge", () => {
	afterEach(cleanup);

	it("says Treinador for a male coach", () => {
		renderName(new Map([["par-1", "M"]]));
		expect(screen.getByText("Treinador")).toBeInTheDocument();
	});

	it("says Treinadora for a female coach", () => {
		renderName(new Map([["par-1", "F"]]));
		expect(screen.getByText("Treinadora")).toBeInTheDocument();
	});

	it("says Treinador(a) while the gender is not set", () => {
		renderName(new Map([["par-1", null]]));
		expect(screen.getByText("Treinador(a)")).toBeInTheDocument();
	});

	it("shows no badge for a parent who is not a coach", () => {
		renderName(new Map());
		expect(screen.queryByText(/Treinador/)).toBeNull();
	});
});
