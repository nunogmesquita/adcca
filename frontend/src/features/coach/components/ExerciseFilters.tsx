import { type ExerciseFilters as Filters, UT_PARTS, type UtPart } from "@/api/coachLibrary";
import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";
import { useReferencial } from "../referencial/useReferencial";

interface ExerciseFiltersProps {
	readonly filters: Filters;
	readonly authors: readonly { id: string; name: string }[];
	readonly onChange: (filters: Filters) => void;
}

/** Narrows the library by text, part of the training, number of players and author. */
export function ExerciseFilters({ filters, authors, onChange }: ExerciseFiltersProps) {
	const referencial = useReferencial();
	const active = Boolean(
		filters.q ||
			filters.part ||
			filters.players != null ||
			filters.authorId ||
			filters.moment ||
			filters.principle,
	);
	return (
		<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
			<Field
				label={t("coach.library.search")}
				value={filters.q ?? ""}
				placeholder={t("coach.library.searchPlaceholder")}
				onChange={(q) => onChange({ ...filters, q: q || undefined })}
			/>
			<SelectField
				label={t("coach.library.fields.part")}
				value={filters.part ?? ""}
				nullable
				nullLabel={t("coach.library.allParts")}
				options={UT_PARTS.map((part) => ({ value: part, label: t(`coach.library.part.${part}`) }))}
				onChange={(part) =>
					onChange({ ...filters, part: (part || undefined) as UtPart | undefined })
				}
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
			{referencial && (
				<>
					<SelectField
						label={t("coach.library.details.moment")}
						value={filters.moment ?? ""}
						nullable
						nullLabel={t("coach.library.allMoments")}
						options={referencial.moments.map((m) => ({ value: m.code, label: m.name }))}
						onChange={(moment) => onChange({ ...filters, moment: moment || undefined })}
					/>
					<SelectField
						label={t("coach.library.principle")}
						value={filters.principle ?? ""}
						nullable
						nullLabel={t("coach.library.allPrinciples")}
						options={referencial.principles.map((p) => ({ value: p.code, label: p.name }))}
						onChange={(principle) => onChange({ ...filters, principle: principle || undefined })}
					/>
				</>
			)}
			{active && (
				<div className="sm:col-span-2 lg:col-span-4">
					<Button variant="ghost" size="sm" onClick={() => onChange({})}>
						{t("coach.library.clear")}
					</Button>
				</div>
			)}
		</div>
	);
}
