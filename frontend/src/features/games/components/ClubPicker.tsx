import { useId, useMemo, useState } from "react";
import { fetchClubs, type OpponentClub } from "@/api/opponentClubs";
import { Button } from "@/components/ui/Button";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { hasClub, matchClubs } from "../clubSearch";
import { createClubWithCrest } from "../createClubWithCrest";
import { ClubCrest } from "./ClubCrest";
import { ClubForm } from "./ClubForm";

/** The club as the game form knows it: enough to show it before the list has loaded. */
export interface PickedClub {
	id: string;
	name: string;
	initials?: string;
	crestUrl?: string | null;
}

interface ClubPickerProps {
	readonly value: PickedClub | null;
	/** A club picked from the list or just created; null when "Trocar" clears it. */
	readonly onChange: (club: OpponentClub | null) => void;
	readonly label?: string;
	readonly errorMessage?: string;
}

/**
 * Picks the opponent from the shared clubs list, or creates a new club on the spot. The list is
 * small, so it loads once, shows every club in a scrolling list, and filters as the name is typed,
 * ignoring case and accents.
 */
export function ClubPicker({
	value,
	onChange,
	label = t("games.club.label"),
	errorMessage,
}: ClubPickerProps) {
	const id = useId();
	const clubs = useAsync(fetchClubs, []);
	const [query, setQuery] = useState("");
	const [creating, setCreating] = useState(false);
	const [crestError, setCrestError] = useState<string | null>(null);
	const all = clubs.data ?? [];
	const matches = useMemo(() => matchClubs(all, query, all.length), [all, query]);
	const canCreate = query.trim() !== "" && !hasClub(all, query);

	const pick = (club: OpponentClub) => {
		setQuery("");
		setCreating(false);
		onChange(club);
	};

	if (value) {
		const full = all.find((c) => c.id === value.id);
		return (
			<div>
				<p className="text-label mb-1 text-on-surface-variant">{label}</p>
				<div className="flex min-h-12 items-center gap-3 rounded-lg border border-border px-3 py-2">
					<ClubCrest
						name={value.name}
						initials={full?.initials ?? value.initials ?? value.name.slice(0, 2).toUpperCase()}
						crestUrl={full?.crestUrl ?? value.crestUrl}
						size="md"
					/>
					<span className="flex-1 font-medium text-on-surface">{full?.name ?? value.name}</span>
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={() => {
							setCrestError(null);
							onChange(null);
						}}
					>
						{t("games.club.change")}
					</Button>
				</div>
				{crestError && (
					<p role="alert" className="mt-1 text-xs text-status-danger-text">
						{crestError}
					</p>
				)}
			</div>
		);
	}

	if (creating) {
		return (
			<div>
				<p className="text-label mb-1 text-on-surface-variant">{t("games.club.createTitle")}</p>
				<ClubForm
					initial={{ name: query.trim(), pavilionName: null, pavilionMapsUrl: null }}
					submitLabel={t("games.club.save")}
					withCrest
					onSubmit={async (input, crest) => {
						const created = await createClubWithCrest(input, crest);
						clubs.reload();
						setCrestError(created.crestError);
						pick(created.club);
					}}
					onCancel={() => setCreating(false)}
				/>
			</div>
		);
	}

	return (
		<div>
			<label htmlFor={id} className="text-label mb-1 block text-on-surface-variant">
				{label}
				<span className="text-status-danger-text"> *</span>
			</label>
			<input
				id={id}
				type="search"
				value={query}
				onChange={(e) => setQuery(e.target.value)}
				placeholder={t("games.club.search")}
				autoComplete="off"
				aria-describedby={errorMessage ? `${id}-error` : undefined}
				className="form-input"
			/>
			{errorMessage && (
				<p id={`${id}-error`} className="mt-1 text-xs text-status-danger-text">
					{errorMessage}
				</p>
			)}
			{clubs.status === "error" && (
				<p role="alert" className="mt-1 text-xs text-status-danger-text">
					{t("games.club.loadError")}
				</p>
			)}
			{(query.trim() !== "" || all.length > 0) && clubs.status === "ready" && (
				<ul
					aria-label={t("games.club.search")}
					className="mt-1 max-h-80 overflow-y-auto overscroll-contain rounded-lg border border-border"
				>
					{matches.map((club) => (
						<li key={club.id}>
							<button
								type="button"
								onClick={() => pick(club)}
								className="flex min-h-12 w-full items-center gap-3 border-b border-border px-3 py-2 text-left last:border-b-0 hover:bg-surface-dim focus-visible:bg-surface-dim"
							>
								<ClubCrest
									name={club.name}
									initials={club.initials}
									crestUrl={club.crestUrl}
									size="md"
								/>
								<span className="text-on-surface">{club.name}</span>
							</button>
						</li>
					))}
					{matches.length === 0 && !canCreate && (
						<li className="px-3 py-3 text-sm text-text-light">{t("games.club.noMatch")}</li>
					)}
					{canCreate && (
						<li>
							<button
								type="button"
								onClick={() => setCreating(true)}
								className="min-h-12 w-full px-3 py-2 text-left font-semibold text-primary hover:bg-surface-dim"
							>
								{t("games.club.create", { name: query.trim() })}
							</button>
						</li>
					)}
				</ul>
			)}
		</div>
	);
}
