import type React from "react";
import type { AdminActivity } from "@/api/activities";
import { schoolYearLabel, weekdayLabel } from "@/data/constants";

interface ActivityReadViewProps {
	activity: AdminActivity;
}

export function ActivityReadView({ activity }: Readonly<ActivityReadViewProps>) {
	return (
		<div className="space-y-8">
			<ReadSection title="Atividade">
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
					<ReadField label="Modalidade" value={activity.sport} />
					<ReadField label="Escalão" value={activity.level} />
					<ReadField label="Preço" value={`${activity.price} EUR`} />
					<ReadField label="Local" value={activity.location} />
					<ReadField label="Programa" value={activity.program} />
					<ReadField label="Treinador" value={activity.coach ?? "A definir"} />
					<ReadField
						label="Data de início"
						value={
							activity.startDate ? new Date(activity.startDate).toLocaleDateString("pt-PT") : ""
						}
					/>
					<ReadField label="Nota" value={activity.note ?? ""} />
					<ReadField
						label="Seguro"
						value={activity.insuranceFee != null ? `${activity.insuranceFee} EUR` : ""}
					/>
					<ReadField
						label="Inscrição Anual"
						value={
							activity.annualEnrollmentFee != null ? `${activity.annualEnrollmentFee} EUR` : ""
						}
					/>
				</div>
			</ReadSection>
			<ReadSection title="Horário">
				<div className="space-y-1">
					{activity.schedule.map((s) => (
						<p key={`${s.weekday}-${s.startTime}`} className="text-sm text-gray-800">
							<span className="font-medium">{weekdayLabel(s.weekday)}</span> {s.startTime}–
							{s.endTime}
						</p>
					))}
				</div>
			</ReadSection>
			<ReadSection title="Anos de nascimento">
				<p className="text-sm text-gray-800">
					{activity.birthYears.length > 0 ? activity.birthYears.join(", ") : "—"}
				</p>
			</ReadSection>
			<ReadSection title="Anos escolares">
				{activity.schoolYears.length > 0 ? (
					<div className="flex flex-wrap gap-2">
						{activity.schoolYears.map((sy) => (
							<span
								key={sy}
								className="rounded bg-primary/10 px-2 py-1 text-xs font-medium text-primary"
							>
								{schoolYearLabel(sy)}
							</span>
						))}
					</div>
				) : (
					<p className="text-sm text-gray-800">—</p>
				)}
			</ReadSection>
		</div>
	);
}

function ReadSection({ title, children }: Readonly<{ title: string; children: React.ReactNode }>) {
	return (
		<div className="mb-2">
			<h2 className="text-lg font-semibold text-gray-800 mb-4 pb-2 border-b border-border">
				{title}
			</h2>
			{children}
		</div>
	);
}

function ReadField({ label, value }: Readonly<{ label: string; value: string }>) {
	return (
		<div>
			<p className="text-xs font-medium text-text-light mb-1">{label}</p>
			<p className="text-sm text-gray-800">{value || "—"}</p>
		</div>
	);
}
