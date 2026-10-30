import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CoachDetailsFields } from "./CoachDetailsFields";

afterEach(() => {
	cleanup();
});

const empty = { address: "", postalCode: "", city: "", profession: "" };

describe("CoachDetailsFields", () => {
	it("passes on what is typed, keeping the other fields", async () => {
		const onChange = vi.fn();
		render(<CoachDetailsFields value={{ ...empty, city: "Porto" }} onChange={onChange} />);

		await userEvent.type(screen.getByLabelText("Profissão"), "P");

		expect(onChange).toHaveBeenCalledWith({ ...empty, city: "Porto", profession: "P" });
	});

	it("shows the values as text when not editing", () => {
		render(
			<CoachDetailsFields
				value={{ ...empty, profession: "Professora" }}
				onChange={vi.fn()}
				editing={false}
			/>,
		);

		expect(screen.getByText("Professora")).toBeInTheDocument();
		expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
	});
});
