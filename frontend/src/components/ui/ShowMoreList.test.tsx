import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { ShowMoreList } from "./ShowMoreList";

afterEach(cleanup);

const items = Array.from({ length: 7 }, (_, i) => `Item ${i + 1}`);

function show(list = items) {
	render(
		<ShowMoreList items={list} pageSize={3} itemKey={(item) => item} renderItem={(item) => item} />,
	);
}

describe("ShowMoreList", () => {
	it("shows the first page and adds a page each tap until all are shown", async () => {
		show();
		expect(screen.getAllByRole("listitem")).toHaveLength(3);
		await userEvent.click(screen.getByRole("button", { name: "Ver mais (3)" }));
		expect(screen.getAllByRole("listitem")).toHaveLength(6);
		await userEvent.click(screen.getByRole("button", { name: "Ver mais (1)" }));
		expect(screen.getAllByRole("listitem")).toHaveLength(7);
		expect(screen.queryByRole("button")).toBeNull();
	});

	it("has no button when everything fits", () => {
		show(items.slice(0, 3));
		expect(screen.queryByRole("button")).toBeNull();
	});
});
