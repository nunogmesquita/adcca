import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CollapsibleGroup, CollapsibleSection } from "./CollapsibleSection";

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

function Draft() {
	const [value, setValue] = useState("");
	return <input aria-label="Rascunho" value={value} onChange={(e) => setValue(e.target.value)} />;
}

function show() {
	render(
		<CollapsibleGroup>
			<CollapsibleSection title="Horários">
				<Draft />
			</CollapsibleSection>
			<CollapsibleSection title="WhatsApp">
				<p>Grupos</p>
			</CollapsibleSection>
		</CollapsibleGroup>,
	);
}

const toggle = (name: string) => screen.getByRole("button", { name });

describe("CollapsibleSection in a group", () => {
	it("starts with every section closed", () => {
		show();

		expect(toggle("Horários")).toHaveAttribute("aria-expanded", "false");
		expect(toggle("WhatsApp")).toHaveAttribute("aria-expanded", "false");
	});

	it("opening a section closes the other", async () => {
		show();

		await userEvent.click(toggle("Horários"));
		await userEvent.click(toggle("WhatsApp"));

		expect(toggle("Horários")).toHaveAttribute("aria-expanded", "false");
		expect(toggle("WhatsApp")).toHaveAttribute("aria-expanded", "true");
		expect(screen.getByText("Grupos")).toBeVisible();
	});

	it("closing the open section leaves none open", async () => {
		show();

		await userEvent.click(toggle("Horários"));
		await userEvent.click(toggle("Horários"));

		expect(toggle("Horários")).toHaveAttribute("aria-expanded", "false");
	});

	it("keeps a closed section's unsaved draft", async () => {
		show();
		await userEvent.click(toggle("Horários"));
		await userEvent.type(screen.getByLabelText("Rascunho"), "novo link");

		await userEvent.click(toggle("WhatsApp"));
		await userEvent.click(toggle("Horários"));

		expect(screen.getByLabelText("Rascunho")).toHaveValue("novo link");
	});

	it("scrolls the opened section into view", async () => {
		const scrollIntoView = vi.fn();
		Element.prototype.scrollIntoView = scrollIntoView;
		show();

		await userEvent.click(toggle("WhatsApp"));

		expect(scrollIntoView).toHaveBeenCalledOnce();
		expect(scrollIntoView).toHaveBeenCalledWith({ block: "start" });
	});
});

describe("CollapsibleSection alone", () => {
	it("opens and closes by itself", async () => {
		render(<CollapsibleSection title="Horários">Conteúdo</CollapsibleSection>);

		await userEvent.click(toggle("Horários"));

		expect(toggle("Horários")).toHaveAttribute("aria-expanded", "true");
	});

	it("opens when the title text is clicked, not just the arrow", async () => {
		render(<CollapsibleSection title="Horários">Conteúdo</CollapsibleSection>);

		await userEvent.click(screen.getByText("Horários"));

		expect(toggle("Horários")).toHaveAttribute("aria-expanded", "true");
		expect(screen.getByText("Conteúdo")).toBeVisible();
	});
});
