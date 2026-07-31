import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { t } from "@/i18n";

export interface TypeaheadItem {
	id: string;
	label: string;
	sublabel?: string;
}

interface TypeaheadProps {
	placeholder?: string;
	minChars?: number;
	debounceMs?: number;
	onSearch: (query: string) => Promise<TypeaheadItem[]>;
	onSelect: (item: TypeaheadItem) => void;
	noResultsText?: string;
	loadingText?: string;
}

export function Typeahead({
	placeholder = t("common.searchPlaceholder"),
	minChars = 3,
	debounceMs = 300,
	onSearch,
	onSelect,
	noResultsText = t("common.noResultsShort"),
	loadingText = t("common.searching"),
}: Readonly<TypeaheadProps>) {
	const [query, setQuery] = useState("");
	const [results, setResults] = useState<TypeaheadItem[]>([]);
	const [loading, setLoading] = useState(false);
	const [open, setOpen] = useState(false);
	const [activeIdx, setActiveIdx] = useState(-1);
	const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const containerRef = useRef<HTMLDivElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);

	const doSearch = useCallback(
		async (q: string) => {
			if (q.length < minChars) {
				setResults([]);
				setOpen(false);
				return;
			}
			setLoading(true);
			try {
				const items = await onSearch(q);
				setResults(items);
				setOpen(true);
				setActiveIdx(-1);
			} catch {
				setResults([]);
			} finally {
				setLoading(false);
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
				onSelect(selected);
				setOpen(false);
				setQuery(selected.label);
			}
		} else if (e.key === "Escape") {
			setOpen(false);
		}
	}

	function handleSelect(item: TypeaheadItem) {
		onSelect(item);
		setQuery(item.label);
		setOpen(false);
	}

	const showDropdown = open && query.length >= minChars;

	return (
		<div ref={containerRef} className="relative">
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
				className="form-input w-full"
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
					className="absolute left-0 top-full z-50 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-border bg-white py-1 shadow-lg"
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
							onMouseDown={() => handleSelect(item)}
							className={`cursor-pointer px-3 py-2 text-sm ${i === activeIdx ? "bg-primary/10 text-primary" : "text-gray-800 hover:bg-bg-light"}`}
						>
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
