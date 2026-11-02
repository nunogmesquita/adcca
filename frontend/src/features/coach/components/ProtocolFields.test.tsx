import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProtocolFields } from "./ProtocolFields";

afterEach(cleanup);

describe("ProtocolFields", () => {
	it("keeps what was typed and reads the frame rate as a number", () => {
		const onChange = vi.fn();
		render(<ProtocolFields value={{ device: "My Jump" }} onChange={onChange} />);
		expect(screen.getByLabelText("Aparelho")).toHaveValue("My Jump");
		fireEvent.change(screen.getByLabelText("Imagens por segundo"), { target: { value: "240" } });
		expect(onChange).toHaveBeenCalledWith({ device: "My Jump", frameRate: 240 });
	});

	it("clears the frame rate when emptied", () => {
		const onChange = vi.fn();
		render(<ProtocolFields value={{ frameRate: 240 }} onChange={onChange} />);
		fireEvent.change(screen.getByLabelText("Imagens por segundo"), { target: { value: "" } });
		expect(onChange).toHaveBeenCalledWith({ frameRate: null });
	});
});
