import { useCallback, useEffect, useState } from "react";
import type { Blackout } from "@/api/coachCalendar";
import {
	createSeasonBlackout,
	deleteSeasonBlackout,
	fetchSeasonBlackouts,
} from "@/api/seasonBlackouts";
import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { Alert, Badge, Button } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";

interface BlackoutsSectionProps {
	/** The season whose days off are managed, e.g. "2026/2027". */
	readonly season: string;
}

/** The club-wide days nobody trains: national holidays and school breaks. */
export function BlackoutsSection({ season }: Readonly<BlackoutsSectionProps>) {
	const [items, setItems] = useState<Blackout[] | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const [name, setName] = useState("");
	const [from, setFrom] = useState("");
	const [to, setTo] = useState("");
	const [kind, setKind] = useState<"HOLIDAY" | "SCHOOL_BREAK">("SCHOOL_BREAK");

	const load = useCallback(async () => {
		try {
			setItems(await fetchSeasonBlackouts(season));
		} catch (err) {
			setItems([]);
			setError(err instanceof Error ? err.message : t("admin.settings.blackouts.errorLoad"));
		}
	}, [season]);

	useEffect(() => {
		void load();
	}, [load]);

	const run = async (action: () => Promise<void>) => {
		setBusy(true);
		setError(null);
		try {
			await action();
			await load();
		} catch (err) {
			setError(err instanceof Error ? err.message : t("admin.settings.blackouts.errorSave"));
		} finally {
			setBusy(false);
		}
	};

	const valid = name.trim() !== "" && from !== "" && to !== "" && to >= from;

	return (
		<section className="flex flex-col rounded-xl border border-border bg-surface p-6 shadow-sm">
			<h2 className="mb-1 text-sm font-semibold text-on-surface-variant">
				{t("admin.settings.blackouts.title")}
			</h2>
			<p className="mb-4 text-xs text-text-light">{t("admin.settings.blackouts.description")}</p>

			{error && <Alert className="mb-3">{error}</Alert>}
			{items === null && (
				<p className="text-sm text-text-light">{t("admin.settings.blackouts.loading")}</p>
			)}
			{items?.length === 0 && !error && (
				<p className="text-sm text-text-light">{t("admin.settings.blackouts.empty")}</p>
			)}
			{items && items.length > 0 && (
				<ul className="mb-4 max-h-72 divide-y divide-border overflow-y-auto rounded-lg border border-border">
					{items.map((b) => (
						<li key={b.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
							<span className="min-w-0">
								<span className="flex flex-wrap items-center gap-2">
									<span className="font-medium text-on-surface">{b.name}</span>
									<Badge variant={b.kind === "HOLIDAY" ? "amber" : "blue"}>
										{b.kind === "HOLIDAY"
											? t("admin.settings.blackouts.kindHoliday")
											: t("admin.settings.blackouts.kindBreak")}
									</Badge>
								</span>
								<span className="text-xs text-text-light">
									{b.startDate === b.endDate
										? formatDate(b.startDate)
										: `${formatDate(b.startDate)} – ${formatDate(b.endDate)}`}
								</span>
							</span>
							<button
								type="button"
								disabled={busy}
								onClick={() => run(() => deleteSeasonBlackout(b.id))}
								aria-label={t("admin.settings.blackouts.removeLabel", { name: b.name })}
								className="min-h-11 shrink-0 cursor-pointer px-2 text-sm font-medium text-primary hover:underline disabled:opacity-50"
							>
								{t("admin.settings.blackouts.remove")}
							</button>
						</li>
					))}
				</ul>
			)}

			<form
				onSubmit={(e) => {
					e.preventDefault();
					if (!valid) return;
					void run(async () => {
						await createSeasonBlackout(season, {
							name: name.trim(),
							startDate: from,
							endDate: to,
							kind,
						});
						setName("");
						setFrom("");
						setTo("");
					});
				}}
				className="space-y-3"
			>
				<Field
					label={t("admin.settings.blackouts.name")}
					value={name}
					onChange={setName}
					maxLength={100}
					placeholder={t("admin.settings.blackouts.namePlaceholder")}
				/>
				<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
					<Field
						label={t("admin.settings.blackouts.from")}
						type="date"
						value={from}
						onChange={setFrom}
					/>
					<Field
						label={t("admin.settings.blackouts.to")}
						type="date"
						value={to}
						onChange={setTo}
						min={from}
					/>
					<SelectField
						label={t("admin.settings.blackouts.kind")}
						value={kind}
						onChange={(v) => setKind(v as "HOLIDAY" | "SCHOOL_BREAK")}
						options={[
							{ value: "SCHOOL_BREAK", label: t("admin.settings.blackouts.kindBreak") },
							{ value: "HOLIDAY", label: t("admin.settings.blackouts.kindHoliday") },
						]}
					/>
				</div>
				<Button type="submit" variant="outline" disabled={busy || !valid}>
					{t("admin.settings.blackouts.add")}
				</Button>
			</form>
		</section>
	);
}
