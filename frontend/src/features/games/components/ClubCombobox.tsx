import { useId, useState } from "react";
import type { OpponentClub } from "@/api/opponentClubs";
import { t } from "@/i18n";
import { hasClub, matchClubs } from "../clubSearch";
import { ClubCrest } from "./ClubCrest";

interface ClubComboboxProps {
	readonly clubs: readonly OpponentClub[];
	/** The name as typed or picked; a name not in the list becomes a new club when the form saves. */
	readonly value: string;
	readonly onChange: (name: string) => void;
	readonly label: string;
	readonly className?: string;
}

/**
 * A club name typed into a form row: the matching clubs open in a list under the field, with their
 * crests, and a name nobody has yet ends the list as a new club. Free text, so a row can be filled
 * before the club exists.
 */
export function ClubCombobox({ clubs, value, onChange, label, className = "" }: ClubComboboxProps) {
	const listId = useId();
	const [open, setOpen] = useState(false);
	const [active, setActive] = useState(-1);
	const matches = matchClubs(clubs, value, 6);
	const isNew = value.trim() !== "" && !hasClub(clubs, value);
	const options = [...matches.map((c) => c.name), ...(isNew ? [value.trim()] : [])];
	const shown = open && options.length > 0;

	const choose = (name: string) => {
		onChange(name);
		setOpen(false);
		setActive(-1);
	};

	const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
		if (e.key === "ArrowDown") {
			e.preventDefault();
			setOpen(true);
			setActive((i) => Math.min(i + 1, options.length - 1));
		} else if (e.key === "ArrowUp") {
			e.preventDefault();
			setActive((i) => Math.max(i - 1, 0));
		} else if (e.key === "Enter" && shown && active >= 0) {
			e.preventDefault();
			const name = options[active];
			if (name) choose(name);
		} else if (e.key === "Escape") {
			setOpen(false);
		}
	};

	return (
		<div>
			<input
				role="combobox"
				aria-label={label}
				aria-expanded={shown}
				aria-controls={listId}
				aria-autocomplete="list"
				aria-activedescendant={shown && active >= 0 ? `${listId}-${active}` : undefined}
				value={value}
				onChange={(e) => {
					onChange(e.target.value);
					setOpen(true);
					setActive(-1);
				}}
				onFocus={() => setOpen(true)}
				onBlur={() => setOpen(false)}
				onKeyDown={onKeyDown}
				placeholder={t("games.club.search")}
				autoComplete="off"
				maxLength={120}
				className={`form-input w-full ${className}`}
			/>
			{shown && (
				// In the flow, not floating: the grid scrolls sideways and would clip a floating list.
				<div
					id={listId}
					role="listbox"
					aria-label={label}
					className="mt-1 max-h-72 overflow-auto rounded-lg border border-border bg-surface py-1 shadow-md"
				>
					{options.map((name, i) => {
						const club = matches[i];
						return (
							<div
								key={club?.id ?? "new"}
								id={`${listId}-${i}`}
								role="option"
								tabIndex={-1}
								aria-selected={i === active}
								// Mouse down, not click: the field keeps its focus until the pick lands.
								onMouseDown={(e) => {
									e.preventDefault();
									choose(name);
								}}
								className={`flex min-h-11 cursor-pointer items-center gap-3 px-3 py-1.5 ${
									club ? "text-on-surface" : "border-t border-border font-semibold text-primary"
								} ${i === active ? "bg-surface-dim" : "hover:bg-surface-dim"}`}
							>
								{club ? (
									<>
										<ClubCrest name={club.name} initials={club.initials} crestUrl={club.crestUrl} />
										<span className="truncate">{club.name}</span>
									</>
								) : (
									t("games.club.newOnSave", { name })
								)}
							</div>
						);
					})}
				</div>
			)}
		</div>
	);
}
