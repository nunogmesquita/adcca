import type { ReactNode } from "react";
import type { Metric } from "@/api/coachPhysical";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Drawer } from "@/components/ui/Drawer";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { t } from "@/i18n";
import { builtinTestInfo } from "../physical/testInfo";
import { expectedResults } from "../physical/testNorms";

interface TestInfoPanelProps {
	readonly metric: Metric;
	/** The squad's birth dates: what to expect is shown at their ages. */
	readonly birthDates: readonly string[];
	/** The day of the testing session, for the ages. */
	readonly on: string;
	/** Given when the coach may change this test. */
	readonly onEdit?: () => void;
	readonly onClose: () => void;
}

/** What a test measures, how it is run, what it takes and what to expect; a sheet on phones. */
export function TestInfoPanel({ metric, birthDates, on, onEdit, onClose }: TestInfoPanelProps) {
	const isPhone = useIsPhone();
	const builtin = builtinTestInfo(metric.code);
	const purpose = builtin?.purpose ?? metric.purpose;
	const steps = builtin?.steps ?? metric.steps?.split("\n").filter((step) => step.trim()) ?? [];
	const material = builtin?.material ?? metric.material;
	const expected = expectedResults(metric.code, birthDates, on);
	const empty = !purpose && steps.length === 0 && !material && !metric.expected;

	const body = (
		<div className="space-y-5 text-on-surface">
			{empty && <p className="text-text-light">{t("coach.physical.test.noInfo")}</p>}
			{purpose && (
				<Part title={t("coach.physical.test.purpose")}>
					<p>{purpose}</p>
				</Part>
			)}
			{steps.length > 0 && (
				<Part title={t("coach.physical.test.steps")}>
					<ol className="list-decimal space-y-1.5 pl-5">
						{steps.map((step) => (
							<li key={step}>{step}</li>
						))}
					</ol>
				</Part>
			)}
			{material && (
				<Part title={t("coach.physical.test.material")}>
					<p>{material}</p>
				</Part>
			)}
			{expected.length > 0 && (
				<Part title={t("coach.physical.test.expected")}>
					<table className="w-full text-start tabular-nums">
						<thead className="text-sm text-text-light">
							<tr>
								<th scope="col" className="py-1 text-start font-medium">
									{t("coach.physical.test.age")}
								</th>
								<th scope="col" className="py-1 text-start font-medium">
									{t("coach.physical.test.boys")}
								</th>
								<th scope="col" className="py-1 text-start font-medium">
									{t("coach.physical.test.girls")}
								</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-border">
							{expected.map((row) => (
								<tr key={row.age}>
									<th scope="row" className="py-1.5 text-start font-medium">
										{t("coach.physical.test.years", { age: String(row.age) })}
									</th>
									<td className="py-1.5">{`${row.boys} ${metric.unit}`}</td>
									<td className="py-1.5">{`${row.girls} ${metric.unit}`}</td>
								</tr>
							))}
						</tbody>
					</table>
					<p className="mt-2 text-sm text-text-light">{t("coach.physical.test.source")}</p>
				</Part>
			)}
			{!builtin && metric.expected && (
				<Part title={t("coach.physical.test.expected")}>
					<p className="whitespace-pre-line">{metric.expected}</p>
				</Part>
			)}
			{onEdit && (
				<Button type="button" variant="outline" onClick={onEdit}>
					{t("coach.physical.test.edit")}
				</Button>
			)}
		</div>
	);

	return isPhone ? (
		<Dialog open onClose={onClose} title={metric.name}>
			{body}
		</Dialog>
	) : (
		<Drawer open onClose={onClose} title={metric.name} closeLabel={t("common.close")}>
			{body}
		</Drawer>
	);
}

function Part({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
	return (
		<section aria-label={title}>
			<h3 className="mb-1 text-sm font-semibold text-text-light">{title}</h3>
			{children}
		</section>
	);
}
