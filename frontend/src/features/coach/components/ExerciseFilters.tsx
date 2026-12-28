import type { ExerciseFilters as Filters } from "@/api/coachLibrary";
import { Field } from "@/components/form/Field";
import { SearchField } from "@/components/form/SearchField";
import { SelectField } from "@/components/form/SelectField";
import { Button } from "@/components/ui/Button";
import { ToggleSwitch } from "@/components/ui/ToggleSwitch";
import { t } from "@/i18n";

interface ExerciseFiltersProps {
	readonly filters: Filters;
	readonly authors: readonly { id: string; name: string }[];
	readonly onChange: (filters: Filters) => void;
	/** Only the futsal library has goalkeepers' exercises. */
	readonly futsal?: boolean;
}

/** Narrows the library by text, number of players, author, who it is for and the coach's favourites. */
export function ExerciseFilters({
	filters,
	authors,
	onChange,
	futsal = true,
}: ExerciseFiltersProps) {
	const active = Boolean(
		filters.q ||
			filters.players != null ||
			filters.authorId ||
			filters.goalkeeper != null ||
			filters.favourite,
	);
	const forWho = filters.goalkeeper == null ? "" : filters.goalkeeper ? "goalkeeper" : "field";
	return (
		<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
			<SearchField
				label={t("coach.library.search")}
				showLabel
				value={filters.q ?? ""}
				placeholder={t("coach.library.searchPlaceholder")}
				onChange={(q) => onChange({ ...filters, q: q || undefined })}
			/>
			<Field
				label={t("coach.library.players")}
				value={filters.players == null ? "" : String(filters.players)}
				digitsOnly
				maxLength={2}
				onChange={(v) => onChange({ ...filters, players: v === "" ? undefined : Number(v) })}
			/>
			<SelectField
				label={t("coach.library.author")}
				value={filters.authorId ?? ""}
				nullable
				nullLabel={t("coach.library.allAuthors")}
				options={authors.map((a) => ({ value: a.id, label: a.name }))}
				onChange={(authorId) => onChange({ ...filters, authorId: authorId || undefined })}
			/>
			{futsal && (
				<SelectField
					label={t("coach.library.forWho.filter")}
					value={forWho}
					nullable
					nullLabel={t("coach.library.forWho.all")}
					options={[
						{ value: "field", label: t("coach.library.forWho.field") },
						{ value: "goalkeeper", label: t("coach.library.forWho.goalkeeper") },
					]}
					onChange={(value) =>
						onChange({
							...filters,
							goalkeeper: value === "" ? undefined : value === "goalkeeper",
						})
					}
				/>
			)}
			<div className="col-span-full flex min-h-9 flex-wrap items-center gap-x-6 gap-y-2">
				<div className="flex items-center gap-3 text-sm font-medium text-on-surface">
					<ToggleSwitch
						checked={filters.favourite ?? false}
						onChange={(on) => onChange({ ...filters, favourite: on || undefined })}
						aria-label={t("coach.library.favourite.only")}
					/>
					<span aria-hidden="true">{t("coach.library.favourite.only")}</span>
				</div>
				{active && (
					<Button variant="ghost" size="sm" onClick={() => onChange({})}>
						{t("coach.library.clear")}
					</Button>
				)}
			</div>
		</div>
	);
}
