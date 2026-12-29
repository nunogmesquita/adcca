import { useState } from "react";
import type { AvailableAthlete } from "@/api/teams";
import { SearchField } from "@/components/form/SearchField";
import { FormDialog } from "@/components/ui";
import { EmptyState } from "@/components/ui/EmptyState";
import { t } from "@/i18n";

interface AddAthleteModalProps {
	availableAthletes: AvailableAthlete[];
	/** A rejection is shown in the dialog. */
	onAdd: (athleteIds: string[]) => Promise<void>;
	onClose: () => void;
}

export function AddAthleteModal({
	availableAthletes,
	onAdd,
	onClose,
}: Readonly<AddAthleteModalProps>) {
	const [selected, setSelected] = useState<Set<string>>(new Set());
	const [search, setSearch] = useState("");

	const filtered = availableAthletes.filter((a) =>
		a.name.toLowerCase().includes(search.toLowerCase()),
	);

	function toggleAthlete(id: string) {
		setSelected((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	}

	return (
		<FormDialog
			title={t("admin.teams.addAthletesTitle")}
			description={t("admin.teams.addAthletesSubtitle")}
			maxWidth="max-w-md"
			submitLabel={t("common.add")}
			submitDisabled={selected.size === 0}
			onSubmit={() => onAdd([...selected])}
			onClose={onClose}
			footerStart={
				<span className="text-xs text-text-light">
					{t("common.selected", { count: selected.size })}
				</span>
			}
		>
			<SearchField
				label={t("admin.teams.searchAthlete")}
				placeholder={t("admin.teams.searchAthlete")}
				value={search}
				onChange={setSearch}
			/>
			<div className="max-h-64 overflow-y-auto space-y-1">
				{filtered.length === 0 && <EmptyState message={t("admin.teams.noAvailableAthletes")} />}
				{filtered.map((athlete) => (
					<label
						key={athlete.id}
						className={`flex min-h-11 items-center gap-3 border px-3 py-2 cursor-pointer transition ${
							selected.has(athlete.id)
								? "border-navy-fill bg-surface-container"
								: "border-outline hover:bg-surface-dim"
						}`}
					>
						<input
							type="checkbox"
							checked={selected.has(athlete.id)}
							onChange={() => toggleAthlete(athlete.id)}
							className="checkbox-primary"
						/>
						<span className="flex-1 text-sm font-medium text-on-surface">{athlete.name}</span>
						<span className="text-xs text-text-light">{athlete.gender}</span>
					</label>
				))}
			</div>
		</FormDialog>
	);
}
