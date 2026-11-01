import { type FormEvent, useEffect, useState } from "react";
import { fetchGrowth, type Growth, saveParentHeights } from "@/api/coachPhysical";
import { LineChartCard } from "@/components/charts";
import { Field } from "@/components/form/Field";
import { Alert, Button } from "@/components/ui";
import { t } from "@/i18n";
import { maturityLabel } from "../physical/fitness";
import { formatNumber, measurementData, parseResult } from "../physical/physical";

const MIN_HEIGHT = 100;
const MAX_HEIGHT = 230;

interface GrowthPanelProps {
	readonly athleteId: string;
	/** Only the coaches of the athlete's current squad write. */
	readonly canEdit: boolean;
}

const plain = (value: number) => formatNumber(value, 1);
const shown = (value: number | null) => (value == null ? "" : String(value).replace(".", ","));

function validHeight(text: string): number | null | "invalid" {
	const parsed = parseResult(text);
	if (parsed === "invalid" || parsed === null) return parsed;
	return parsed < MIN_HEIGHT || parsed > MAX_HEIGHT ? "invalid" : parsed;
}

/** Height and weight over time and, from U13, how far the player is towards adult height. */
export function GrowthPanel({ athleteId, canEdit }: GrowthPanelProps) {
	const [growth, setGrowth] = useState<Growth | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let current = true;
		fetchGrowth(athleteId)
			.then((loaded) => {
				if (current) setGrowth(loaded);
			})
			.catch((err) => {
				if (current) {
					setError(err instanceof Error ? err.message : t("coach.physical.growth.errorLoad"));
				}
			});
		return () => {
			current = false;
		};
	}, [athleteId]);

	if (error) return <Alert>{error}</Alert>;
	if (!growth) {
		return <p className="text-sm text-text-light">{t("coach.physical.growth.loading")}</p>;
	}
	if (!growth.consent) return null;

	const { maturity } = growth;
	return (
		<section aria-label={t("coach.physical.growth.title")} className="space-y-4">
			<h2 className="text-base font-semibold text-on-surface">
				{t("coach.physical.growth.title")}
			</h2>
			{maturity && (
				<div className="max-w-2xl space-y-1">
					<p className="font-medium text-on-surface">
						{maturityLabel(maturity)}
						{maturity.growthPhase && `. ${t("coach.physical.maturity.growthPhase")}`}
					</p>
					{maturity.predictedAdultHeight != null && (
						<>
							<p className="text-sm text-text-light">
								{t("coach.physical.growth.predicted", {
									height: formatNumber(maturity.predictedAdultHeight, 0),
								})}
							</p>
							<p className="text-xs text-text-light">{t("coach.physical.growth.method")}</p>
						</>
					)}
				</div>
			)}
			<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
				<LineChartCard
					title={t("coach.physical.growth.heightChart")}
					data={measurementData(growth.heights)}
					formatValue={plain}
					formatTick={plain}
					fitValues
				/>
				<LineChartCard
					title={t("coach.physical.growth.weightChart")}
					data={measurementData(growth.weights)}
					formatValue={plain}
					formatTick={plain}
					fitValues
				/>
			</div>
			{maturity && growth.parentHeightsConsent && canEdit && (
				<ParentHeightsForm growth={growth} onSaved={setGrowth} />
			)}
			{maturity && !growth.parentHeightsConsent && (
				<p className="text-sm text-text-light">{t("coach.physical.growth.parentsLocked")}</p>
			)}
		</section>
	);
}

function ParentHeightsForm({
	growth,
	onSaved,
}: Readonly<{ growth: Growth; onSaved: (growth: Growth) => void }>) {
	const [father, setFather] = useState(shown(growth.fatherHeight));
	const [mother, setMother] = useState(shown(growth.motherHeight));
	const [busy, setBusy] = useState(false);
	const [saved, setSaved] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const submit = async (event: FormEvent) => {
		event.preventDefault();
		const fatherHeight = validHeight(father);
		const motherHeight = validHeight(mother);
		if (fatherHeight === "invalid" || motherHeight === "invalid") {
			setError(t("coach.physical.growth.invalid"));
			return;
		}
		setBusy(true);
		setError(null);
		try {
			onSaved(await saveParentHeights(growth.athleteId, { fatherHeight, motherHeight }));
			setSaved(true);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.physical.growth.errorSave"));
		} finally {
			setBusy(false);
		}
	};

	return (
		<form onSubmit={submit} className="max-w-xl space-y-3">
			<div>
				<h3 className="text-sm font-semibold text-on-surface">
					{t("coach.physical.growth.parents")}
				</h3>
				<p className="text-xs text-text-light">{t("coach.physical.growth.parentsHint")}</p>
			</div>
			{error && <Alert>{error}</Alert>}
			<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
				<Field
					label={t("coach.physical.growth.father")}
					value={father}
					onChange={(next) => {
						setFather(next);
						setSaved(false);
					}}
				/>
				<Field
					label={t("coach.physical.growth.mother")}
					value={mother}
					onChange={(next) => {
						setMother(next);
						setSaved(false);
					}}
				/>
			</div>
			<div className="flex items-center gap-3">
				<Button type="submit" variant="outline" loading={busy} loadingText={t("common.saving")}>
					{t("coach.physical.growth.save")}
				</Button>
				<p role="status" className="text-sm text-text-light">
					{saved ? t("coach.physical.growth.saved") : ""}
				</p>
			</div>
		</form>
	);
}
