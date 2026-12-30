import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { reportRequestFailure } from "./ErrorToast";
import { Typeahead, type TypeaheadItem } from "./Typeahead";

vi.mock("./ErrorToast", () => ({ reportRequestFailure: vi.fn() }));

afterEach(() => {
	cleanup();
});

beforeEach(() => {
	vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
	vi.useRealTimers();
});

/** Lets the pause before a search go by, and its answer arrive. */
const searchTime = () => act(() => vi.advanceTimersByTimeAsync(300));

const texts = { placeholder: "Pesquisar por nome", noResultsText: "Sem resultados" };
/** The results here are already what the field shows. */
const field = { ...texts, minChars: 3, toItem: (result: TypeaheadItem) => result };

const mockResults = [
	{ id: "1", label: "João Silva", sublabel: "15/05/2017" },
	{ id: "2", label: "João Santos", sublabel: "10/03/2016" },
];

function setup(props: Partial<React.ComponentProps<typeof Typeahead<TypeaheadItem>>> = {}) {
	const onSearch = vi.fn().mockResolvedValue(mockResults);
	const onSelect = vi.fn();
	const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
	render(<Typeahead {...field} onSearch={onSearch} onSelect={onSelect} {...props} />);
	return { onSearch, onSelect, user };
}

describe("Typeahead", () => {
	it("should render input with placeholder", () => {
		// Given / When
		render(
			<Typeahead
				{...field}
				onSearch={vi.fn()}
				onSelect={vi.fn()}
				placeholder="Pesquisar atleta..."
			/>,
		);

		// Then
		expect(screen.getByPlaceholderText("Pesquisar atleta...")).toBeInTheDocument();
	});

	it("should not search when input has fewer chars than minChars", async () => {
		// Given
		const { onSearch, user } = setup({ onSearch: vi.fn().mockResolvedValue([]) });

		// When
		await user.type(screen.getByRole("combobox"), "Jo");
		vi.advanceTimersByTime(400);

		// Then
		expect(onSearch).not.toHaveBeenCalled();
	});

	it("should search after typing minChars and debounce", async () => {
		// Given
		const { onSearch, user } = setup();

		// When
		await user.type(screen.getByRole("combobox"), "Joã");
		vi.advanceTimersByTime(300);

		// Then
		await screen.findByText("João Silva");
		expect(onSearch).toHaveBeenCalledWith("Joã");
	});

	it("shows a person's photo beside their name when the result has one", async () => {
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		render(
			<Typeahead
				{...field}
				onSearch={vi.fn().mockResolvedValue([
					{
						id: "1",
						label: "Rita Pereira",
						avatar: { initial: "RP", photoUrl: "https://s3/rita.jpg" },
					},
					{ id: "2", label: "Rui Pereira", avatar: { initial: "RP2", photoUrl: null } },
				])}
				onSelect={vi.fn()}
			/>,
		);

		await user.type(screen.getByRole("combobox"), "Per");
		vi.advanceTimersByTime(300);

		const rita = await screen.findByRole("option", { name: /Rita Pereira/ });
		expect(rita.querySelector("img")).toHaveAttribute("src", "https://s3/rita.jpg");
		expect(screen.getByText("RP2")).toBeInTheDocument();
	});

	it("keeps the photo on the card of the selected person", () => {
		const { container } = render(
			<Typeahead
				{...field}
				onSearch={vi.fn()}
				onSelect={vi.fn()}
				value={{
					id: "1",
					label: "Rita Pereira",
					avatar: { initial: "RP", photoUrl: "https://s3/rita.jpg" },
				}}
			/>,
		);

		expect(container.querySelector("img")).toHaveAttribute("src", "https://s3/rita.jpg");
	});

	it("should display results after search", async () => {
		// Given
		const { user } = setup();

		// When
		await user.type(screen.getByRole("combobox"), "João");
		vi.advanceTimersByTime(300);

		// Then
		expect(await screen.findByText("João Silva")).toBeInTheDocument();
		expect(await screen.findByText("João Santos")).toBeInTheDocument();
	});

	it("should display sublabel next to result", async () => {
		// Given
		const { user } = setup();

		// When
		await user.type(screen.getByRole("combobox"), "João");
		vi.advanceTimersByTime(300);

		// Then
		expect(await screen.findByText("15/05/2017")).toBeInTheDocument();
	});

	it("should show no results text when search returns empty", async () => {
		// Given
		const { user } = setup({
			onSearch: vi.fn().mockResolvedValue([]),
			noResultsText: "Nenhum encontrado",
		});

		// When
		await user.type(screen.getByRole("combobox"), "xyz");
		vi.advanceTimersByTime(300);

		// Then
		expect(await screen.findByText("Nenhum encontrado")).toBeInTheDocument();
	});

	it("should call onSelect when clicking a result", async () => {
		// Given
		const { onSelect, user } = setup();

		// When
		await user.type(screen.getByRole("combobox"), "João");
		vi.advanceTimersByTime(300);
		await user.click(await screen.findByText("João Silva"));

		// Then
		expect(onSelect).toHaveBeenCalledWith(mockResults[0]);
	});

	it("should navigate results with arrow keys and select with Enter", async () => {
		// Given
		const { onSelect, user } = setup();

		// When
		await user.type(screen.getByRole("combobox"), "João");
		vi.advanceTimersByTime(300);
		await screen.findByText("João Silva");
		await user.keyboard("{ArrowDown}");
		await user.keyboard("{Enter}");

		// Then
		expect(onSelect).toHaveBeenCalledWith(mockResults[0]);
	});

	it("keeps Enter from sending the form around it", async () => {
		const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		render(
			<form onSubmit={onSubmit}>
				<Typeahead
					{...field}
					onSearch={vi.fn().mockResolvedValue(mockResults)}
					onSelect={vi.fn()}
				/>
				<button type="submit">Guardar</button>
			</form>,
		);

		await user.type(screen.getByRole("combobox"), "João{Enter}");
		await searchTime();
		await user.keyboard("{Enter}");

		expect(onSubmit).not.toHaveBeenCalled();
	});

	it("should close dropdown on Escape", async () => {
		// Given
		const { user } = setup();

		// When
		await user.type(screen.getByRole("combobox"), "João");
		vi.advanceTimersByTime(300);
		await screen.findByText("João Silva");
		await user.keyboard("{Escape}");

		// Then
		expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
	});

	it("empties once someone is picked, and stays closed", async () => {
		const { onSearch, user } = setup();
		await user.type(screen.getByRole("combobox"), "João");
		vi.advanceTimersByTime(300);

		await user.click(await screen.findByText("João Silva"));
		await searchTime();

		expect(screen.getByRole("combobox")).toHaveValue("");
		expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
		expect(onSearch).toHaveBeenCalledTimes(1);
	});

	it("searches again only when the text changes, not when the page around it does", async () => {
		const search = vi.fn().mockResolvedValue(mockResults);
		const page = () => (
			<Typeahead {...field} onSearch={(text) => search(text)} onSelect={vi.fn()} />
		);
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		const { rerender } = render(page());
		await user.type(screen.getByRole("combobox"), "João");
		await searchTime();

		rerender(page());
		await searchTime();

		expect(search).toHaveBeenCalledTimes(1);
	});

	it("stops saying it is searching once the text is deleted", async () => {
		const { user } = setup({ onSearch: () => new Promise(() => {}) });
		await user.type(screen.getByRole("combobox"), "João");
		await searchTime();
		expect(screen.getByText("A pesquisar...")).toBeInTheDocument();

		await user.clear(screen.getByRole("combobox"));
		await searchTime();

		expect(screen.queryByText("A pesquisar...")).not.toBeInTheDocument();
	});

	it("says when a search fails", async () => {
		const failure = new Error("HTTP 500");
		const { user } = setup({ onSearch: () => Promise.reject(failure) });

		await user.type(screen.getByRole("combobox"), "João");
		await searchTime();

		expect(reportRequestFailure).toHaveBeenCalledWith(failure);
		expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
	});

	it("should have proper aria attributes", () => {
		// Given / When
		render(<Typeahead {...field} onSearch={vi.fn()} onSelect={vi.fn()} />);

		// Then
		const input = screen.getByRole("combobox");
		expect(input).toHaveAttribute("aria-expanded", "false");
		expect(input).toHaveAttribute("aria-autocomplete", "list");
	});

	it("should not let a stale slow response overwrite a newer one", async () => {
		// Given: first query resolves slowly, second query resolves fast
		const slow = [{ id: "s", label: "Stale Result" }];
		const fresh = [{ id: "f", label: "Fresh Result" }];
		let resolveSlow: (v: typeof slow) => void = () => {};
		const onSearch = vi
			.fn()
			.mockImplementationOnce(
				() =>
					new Promise((resolve) => {
						resolveSlow = resolve;
					}),
			)
			.mockResolvedValueOnce(fresh);
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		render(<Typeahead {...field} onSearch={onSearch} onSelect={vi.fn()} />);

		// When: type "abc" (slow, in-flight), then "abcd" (fast, resolves first)
		await user.type(screen.getByRole("combobox"), "abc");
		vi.advanceTimersByTime(300);
		await user.type(screen.getByRole("combobox"), "d");
		vi.advanceTimersByTime(300);
		expect(await screen.findByText("Fresh Result")).toBeInTheDocument();

		// Then: resolving the older request must NOT replace the fresh results
		resolveSlow(slow);
		await Promise.resolve();
		expect(screen.getByText("Fresh Result")).toBeInTheDocument();
		expect(screen.queryByText("Stale Result")).not.toBeInTheDocument();
	});
});

describe("Typeahead - Entity Picker Mode", () => {
	const selectedItem = { id: "1", label: "João Silva", sublabel: "15/05/2017 · EE: Maria Silva" };

	it("should render selected card when value is provided", () => {
		// Given / When
		render(
			<Typeahead
				{...field}
				onSearch={vi.fn()}
				onSelect={vi.fn()}
				value={selectedItem}
				onClear={vi.fn()}
			/>,
		);

		// Then
		expect(screen.getByText("João Silva")).toBeInTheDocument();
		expect(screen.getByText("15/05/2017 · EE: Maria Silva")).toBeInTheDocument();
		expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
	});

	it("should show clear button on selected card", () => {
		// Given / When
		render(
			<Typeahead
				{...field}
				onSearch={vi.fn()}
				onSelect={vi.fn()}
				value={selectedItem}
				onClear={vi.fn()}
			/>,
		);

		// Then
		expect(screen.getByText("Alterar")).toBeInTheDocument();
	});

	it("should call onClear and show search input when clear button is clicked", async () => {
		// Given
		const onClear = vi.fn();
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		const { rerender } = render(
			<Typeahead
				{...field}
				onSearch={vi.fn()}
				onSelect={vi.fn()}
				value={selectedItem}
				onClear={onClear}
			/>,
		);

		// When
		await user.click(screen.getByRole("button"));

		// Then
		expect(onClear).toHaveBeenCalledTimes(1);

		// Simulate parent clearing the value
		rerender(
			<Typeahead {...field} onSearch={vi.fn()} onSelect={vi.fn()} value={null} onClear={onClear} />,
		);
		expect(screen.getByRole("combobox")).toBeInTheDocument();
	});

	it("should not render search input when value is provided", () => {
		// Given / When
		render(
			<Typeahead
				{...field}
				onSearch={vi.fn()}
				onSelect={vi.fn()}
				value={selectedItem}
				onClear={vi.fn()}
			/>,
		);

		// Then
		expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
	});

	it("should render only the label when sublabel is not provided", () => {
		// Given
		const itemNoSublabel = { id: "2", label: "Maria Santos" };

		// When
		render(
			<Typeahead
				{...field}
				onSearch={vi.fn()}
				onSelect={vi.fn()}
				value={itemNoSublabel}
				onClear={vi.fn()}
			/>,
		);

		// Then
		expect(screen.getByText("Maria Santos")).toBeInTheDocument();
	});
});
