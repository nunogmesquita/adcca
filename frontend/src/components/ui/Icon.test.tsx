import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ICONS, Icon } from "./Icon";

afterEach(() => {
	cleanup();
});

describe("Icon", () => {
	it("is hidden from screen readers when it only decorates a label", () => {
		const { container } = render(<Icon name={ICONS.edit} />);

		const icon = container.querySelector(".material-symbols-outlined");
		expect(icon).toHaveTextContent("edit");
		expect(icon).toHaveAttribute("aria-hidden", "true");
		expect(icon).toHaveStyle({ fontSize: "20px" });
	});

	it("is announced when it stands alone with a label", () => {
		render(<Icon name={ICONS.warning} label="Atenção" size={16} />);

		expect(screen.getByRole("img", { name: "Atenção" })).toHaveStyle({ fontSize: "16px" });
	});

	it("keeps one icon per concept for the things every portal shows", () => {
		expect(ICONS.guardian).toBe("family_restroom");
		expect(ICONS.athlete).toBe("person");
		expect(ICONS.team).toBe("groups");
		expect(ICONS.medicalExam).toBe("stethoscope");
		expect(ICONS.remove).toBe("close");
	});
});
