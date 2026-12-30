import type React from "react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { t } from "@/i18n";
import { Avatar } from "./Avatar";
import { Button } from "./Button";
import { reportRequestFailure } from "./ErrorToast";
import { Icon } from "./Icon";

/** How long after the last key the search starts. */
const DEBOUNCE_MS = 300;

/** How a result is listed, and how it shows on the card once it is the value. */
export interface TypeaheadItem {
	id: string;
	label: string;
	sublabel?: string;
	/** Shows the person's photo, or their initials, before the name. */
	avatar?: { initial: string; photoUrl?: string | null };
}

interface TypeaheadProps<T> {
	placeholder: string;
	/** How many letters it takes to start a search. */
	minChars: number;
	onSearch: (query: string) => Promise<readonly T[]>;
	toItem: (result: T) => TypeaheadItem;
	onSelect: (result: T) => void;
	noResultsText: string;
	/** Who is selected: their card then stands in for the box. */
	value?: T | null;
	/** Clears the selected value, which brings the search back. */
	onClear?: () => void;
	/** Ready to type as soon as it shows, e.g. after the button that opens it. */
	autoFocus?: boolean;
}

/** Looks someone up as their name is typed. */
export function Typeahead<T>({
	placeholder,
	minChars,
	onSearch,
	toItem,
	onSelect,
	noResultsText,
	value,
	onClear,
	autoFocus,
}: Readonly<TypeaheadProps<T>>) {
	const [query, setQuery] = useState("");
	const [results, setResults] = useState<readonly T[]>([]);
	const [loading, setLoading] = useState(false);
	const [open, setOpen] = useState(false);
	const [activeIdx, setActiveIdx] = useState(-1);
	const containerRef = useRef<HTMLDivElement>(null);
	const latestSearch = useRef(0);

	const search = useEffectEvent(async (text: string) => {
		const current = ++latestSearch.current;
		if (text.trim().length < minChars) {
			setResults([]);
			setOpen(false);
			setLoading(false);
			return;
		}
		setLoading(true);
		try {
			const found = await onSearch(text);
			// A newer search took over.
			if (current !== latestSearch.current) return;
			setResults(found);
			setOpen(true);
			setActiveIdx(-1);
		} catch (err) {
			if (current !== latestSearch.current) return;
			setResults([]);
			reportRequestFailure(err);
		} finally {
			if (current === latestSearch.current) setLoading(false);
		}
	});

	useEffect(() => {
		const timer = setTimeout(() => search(query), DEBOUNCE_MS);
		return () => clearTimeout(timer);
	}, [query]);

	useEffect(() => {
		function handleClickOutside(e: MouseEvent) {
			if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
				setOpen(false);
			}
		}
		document.addEventListener("mousedown", handleClickOutside);
		return () => document.removeEventListener("mousedown", handleClickOutside);
	}, []);

	function handleKeyDown(e: React.KeyboardEvent) {
		// Enter picks from the list; it must not send the form around the box.
		if (e.key === "Enter") e.preventDefault();
		if (!open) return;
		if (e.key === "ArrowDown") {
			e.preventDefault();
			setActiveIdx((prev) => Math.min(prev + 1, results.length - 1));
		} else if (e.key === "ArrowUp") {
			e.preventDefault();
			setActiveIdx((prev) => Math.max(prev - 1, 0));
		} else if (e.key === "Enter" && activeIdx >= 0) {
			const selected = results[activeIdx];
			if (selected) select(selected);
		} else if (e.key === "Escape") {
			setOpen(false);
		}
	}

	/** Whoever is picked shows on the card or in the page's own list, so the box empties for the next search. */
	function select(result: T) {
		setQuery("");
		setResults([]);
		setOpen(false);
		setActiveIdx(-1);
		onSelect(result);
	}

	if (value) {
		const { label, sublabel, avatar } = toItem(value);
		return (
			<div className="flex items-center gap-3 border border-outline bg-surface px-4 py-3">
				{avatar && <Avatar initial={avatar.initial} photoUrl={avatar.photoUrl} alt="" size="sm" />}
				<div className="flex-1">
					<p className="text-sm font-medium text-on-surface">{label}</p>
					{sublabel && <p className="text-xs text-text-light">{sublabel}</p>}
				</div>
				<Button variant="link" onClick={onClear}>
					{t("common.change")}
				</Button>
			</div>
		);
	}

	const showDropdown = open && query.length >= minChars;

	return (
		<div ref={containerRef} className="relative">
			<Icon
				name="search"
				className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
			/>
			<input
				type="text"
				value={query}
				onChange={(e) => setQuery(e.target.value)}
				onFocus={() => {
					if (results.length > 0 && query.length >= minChars) setOpen(true);
				}}
				onKeyDown={handleKeyDown}
				placeholder={placeholder}
				// biome-ignore lint/a11y/noAutofocus: only where a button just opened the search
				autoFocus={autoFocus}
				className="form-input form-input-search"
				role="combobox"
				aria-expanded={showDropdown}
				aria-autocomplete="list"
				aria-controls="typeahead-listbox"
				aria-activedescendant={activeIdx >= 0 ? `typeahead-opt-${activeIdx}` : undefined}
			/>
			{loading && (
				<span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-text-light">
					{t("common.searching")}
				</span>
			)}
			{showDropdown && (
				<div
					id="typeahead-listbox"
					role="listbox"
					className="absolute left-0 top-full z-50 mt-1 max-h-60 w-full overflow-y-auto border border-outline bg-surface py-1 shadow-lg"
				>
					{results.length === 0 && !loading && (
						<div className="px-3 py-2 text-sm text-text-light">{noResultsText}</div>
					)}
					{results.map((result, i) => {
						const { id, label, sublabel, avatar } = toItem(result);
						return (
							<div
								key={id}
								id={`typeahead-opt-${i}`}
								role="option"
								tabIndex={-1}
								aria-selected={i === activeIdx}
								onMouseDown={() => select(result)}
								className={`cursor-pointer px-3 py-2 text-sm ${avatar ? "flex items-center gap-3" : ""} ${i === activeIdx ? "bg-surface-container text-on-surface" : "text-on-surface hover:bg-bg-light"}`}
							>
								{avatar && (
									<Avatar initial={avatar.initial} photoUrl={avatar.photoUrl} alt="" size="xs" />
								)}
								<span className="font-medium">{label}</span>
								{sublabel && <span className="ml-2 text-xs text-text-light">{sublabel}</span>}
							</div>
						);
					})}
				</div>
			)}
		</div>
	);
}
