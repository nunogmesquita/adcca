import type { ExerciseFilters as Filters } from "@/api/coachLibrary";
import { Field } from "@/components/form/Field";
import { SearchField } from "@/components/form/SearchField";
import { SelectField } from "@/components/form/SelectField";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";
import { useReferencial } from "../referencial/useReferencial";

interface ExerciseFiltersProps {
	readonly filters: Filters;
	readonly authors: readonly { id: string; name: string }[];
	readonly onChange: (filters: Filters) => void;
	/** Only the futsal library has princípios and goalkeepers' exercises. */
	readonly futsal?: boolean;
}

/** Narrows the library by text, number of players, author, princípio and who it is for. */
export function ExerciseFilters({
	filters,
	authors,
	onChange,
	futsal = true,
}: ExerciseFiltersProps) {
	const referencial = useReferencial();
	const active = Boolean(
		filters.q ||
			filters.players != null ||
			filters.authorId ||
			filters.principle ||
			filters.goalkeeper != null,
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
							// A goalkeeper's exercise has no princípio to filter by.
							principle: value === "goalkeeper" ? undefined : filters.principle,
						})
					}
				/>
			)}
			{futsal && referencial && !filters.goalkeeper && (
				<SelectField
					label={t("coach.library.principle")}
					value={filters.principle ?? ""}
					nullable
					nullLabel={t("coach.library.allPrinciples")}
					options={referencial.principles.map((p) => ({ value: p.code, label: p.name }))}
					onChange={(principle) => onChange({ ...filters, principle: principle || undefined })}
				/>
			)}
			{active && (
				<div className="col-span-full">
					<Button variant="ghost" size="sm" onClick={() => onChange({})}>
						{t("coach.library.clear")}
					</Button>
				</div>
			)}
		</div>
	);
}
