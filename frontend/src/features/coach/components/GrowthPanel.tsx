import { useEffect, useState } from "react";
import { fetchGrowth, type Growth } from "@/api/coachPhysical";
import { LineChartCard } from "@/components/charts";
import { Alert, LoadingState } from "@/components/ui";
import { t } from "@/i18n";
import { formatNumber, measurementData } from "../physical/physical";

interface GrowthPanelProps {
	readonly athleteId: string;
}

const plain = (value: number) => formatNumber(value, 1);

/** Height and weight over time. */
export function GrowthPanel({ athleteId }: GrowthPanelProps) {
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
		return <LoadingState />;
	}

	return (
		<section aria-label={t("coach.physical.growth.title")} className="space-y-4">
			<h2 className="text-base font-semibold text-on-surface">
				{t("coach.physical.growth.title")}
			</h2>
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
		</section>
	);
}
