import type React from "react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { Avatar } from "./Avatar";
import { Button } from "./Button";
import { Icon } from "./Icon";

export interface TypeaheadItem {
	id: string;
	label: string;
	sublabel?: string;
	/** Shows the person's photo, or their initials, before the name. */
	avatar?: { initial: string; photoUrl?: string | null };
	data?: unknown;
}

interface TypeaheadProps {
	placeholder?: string;
	minChars?: number;
	debounceMs?: number;
	onSearch: (query: string) => Promise<TypeaheadItem[]>;
	onSelect: (item: TypeaheadItem) => void;
	noResultsText?: string;
	loadingText?: string;
	/** Currently selected item — when set, shows the selected card instead of the input */
	value?: TypeaheadItem | null;
	/** Callback to clear the selected value and return to search mode */
	onClear?: () => void;
	/** Custom render for the selected entity card. Falls back to a default card layout. */
	renderSelected?: (item: TypeaheadItem, onClear: () => void) => ReactNode;
	/** Label for the clear/remove button in the default selected card */
	clearLabel?: string;
}

export function Typeahead({
	placeholder = t("common.searchPlaceholder"),
	minChars = 3,
	debounceMs = 300,
	onSearch,
	onSelect,
	noResultsText = t("common.noResultsShort"),
	loadingText = t("common.searching"),
	value,
	onClear,
	renderSelected,
	clearLabel = t("common.remove"),
}: Readonly<TypeaheadProps>) {
	const [query, setQuery] = useState("");
	const [results, setResults] = useState<TypeaheadItem[]>([]);
	const [loading, setLoading] = useState(false);
	const [open, setOpen] = useState(false);
	const [activeIdx, setActiveIdx] = useState(-1);
	const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const containerRef = useRef<HTMLDivElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const requestIdRef = useRef(0);

	const doSearch = useCallback(
		async (q: string) => {
			if (q.length < minChars) {
				requestIdRef.current += 1;
				setResults([]);
				setOpen(false);
				return;
			}
			const requestId = ++requestIdRef.current;
			setLoading(true);
			try {
				const items = await onSearch(q);
				// Drop responses that were superseded by a newer query.
				if (requestId !== requestIdRef.current) return;
				setResults(items);
				setOpen(true);
				setActiveIdx(-1);
			} catch {
				if (requestId !== requestIdRef.current) return;
				setResults([]);
			} finally {
				if (requestId === requestIdRef.current) setLoading(false);
			}
		},
		[onSearch, minChars],
	);

	useEffect(() => {
		if (timerRef.current) clearTimeout(timerRef.current);
		timerRef.current = setTimeout(() => doSearch(query), debounceMs);
		return () => {
			if (timerRef.current) clearTimeout(timerRef.current);
		};
	}, [query, debounceMs, doSearch]);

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
		if (!open) return;
		if (e.key === "ArrowDown") {
			e.preventDefault();
			setActiveIdx((prev) => Math.min(prev + 1, results.length - 1));
		} else if (e.key === "ArrowUp") {
			e.preventDefault();
			setActiveIdx((prev) => Math.max(prev - 1, 0));
		} else if (e.key === "Enter" && activeIdx >= 0) {
			e.preventDefault();
			const selected = results[activeIdx];
			if (selected) {
				selectItem(selected);
			}
		} else if (e.key === "Escape") {
			setOpen(false);
		}
	}

	function selectItem(item: TypeaheadItem) {
		onSelect(item);
		setQuery(item.label);
		setOpen(false);
	}

	function handleClear() {
		setQuery("");
		setResults([]);
		setOpen(false);
		setActiveIdx(-1);
		onClear?.();
	}

	// If a value is provided, show the selected entity card
	if (value) {
		if (renderSelected) {
			return <>{renderSelected(value, handleClear)}</>;
		}
		return (
			<div className="flex items-center gap-3 border border-outline bg-surface px-4 py-3">
				{value.avatar && (
					<Avatar
						initial={value.avatar.initial}
						photoUrl={value.avatar.photoUrl}
						alt=""
						size="sm"
					/>
				)}
				<div className="flex-1">
					<p className="text-sm font-medium text-on-surface">{value.label}</p>
					{value.sublabel && <p className="text-xs text-text-light">{value.sublabel}</p>}
				</div>
				<Button variant="link" onClick={handleClear}>
					{clearLabel}
				</Button>
			</div>
		);
	}

	const showDropdown = open && query.length >= minChars;

	return (
		<div ref={containerRef} className="relative">
			<Icon
				name="search"
				size={20}
				className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
			/>
			<input
				ref={inputRef}
				type="text"
				value={query}
				onChange={(e) => setQuery(e.target.value)}
				onFocus={() => {
					if (results.length > 0 && query.length >= minChars) setOpen(true);
				}}
				onKeyDown={handleKeyDown}
				placeholder={placeholder}
				className="form-input form-input-search"
				role="combobox"
				aria-expanded={showDropdown}
				aria-autocomplete="list"
				aria-controls="typeahead-listbox"
				aria-activedescendant={activeIdx >= 0 ? `typeahead-opt-${activeIdx}` : undefined}
			/>
			{loading && (
				<span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-text-light">
					{loadingText}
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
					{results.map((item, i) => (
						<div
							key={item.id}
							id={`typeahead-opt-${i}`}
							role="option"
							tabIndex={-1}
							aria-selected={i === activeIdx}
							onMouseDown={() => selectItem(item)}
							className={`cursor-pointer px-3 py-2 text-sm ${item.avatar ? "flex items-center gap-3" : ""} ${i === activeIdx ? "bg-surface-container text-on-surface" : "text-on-surface hover:bg-bg-light"}`}
						>
							{item.avatar && (
								<Avatar
									initial={item.avatar.initial}
									photoUrl={item.avatar.photoUrl}
									alt=""
									size="xs"
								/>
							)}
							<span className="font-medium">{item.label}</span>
							{item.sublabel && (
								<span className="ml-2 text-xs text-text-light">{item.sublabel}</span>
							)}
						</div>
					))}
				</div>
			)}
		</div>
	);
}
