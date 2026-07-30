import { NavButtons } from "@/components/form";
import { t } from "@/i18n";
import { ToggleBtn } from "../components/ToggleBtn";

interface StepExtraProps {
	hasSibling: boolean | null;
	setHasSibling: (v: boolean) => void;
	siblingName: string;
	setSiblingName: (v: string) => void;
	isCoachChild: boolean | null;
	setIsCoachChild: (v: boolean) => void;
	athleteName: string;
	athleteGender: string;
	onBack: () => void;
	onNext: () => void;
}

export function StepExtra({
	hasSibling,
	setHasSibling,
	siblingName,
	setSiblingName,
	isCoachChild,
	setIsCoachChild,
	athleteName,
	athleteGender,
	onBack,
	onNext,
}: Readonly<StepExtraProps>) {
	const article = athleteGender === "M" ? "O" : "A";
	const canProceed = hasSibling !== null && isCoachChild !== null;

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">
				{t("enrollment.stepExtra.title")}
			</h2>
			<div className="space-y-6">
				<div>
					<p className="mb-2 text-sm font-medium text-gray-800">
						{t("enrollment.stepExtra.siblingQuestion", { article, name: athleteName })}
					</p>
					<p className="mb-3 text-xs italic font-semibold text-text-light">
						{t("enrollment.stepExtra.siblingDiscountNote")}
					</p>
					<div className="flex gap-3">
						<ToggleBtn selected={hasSibling === true} onClick={() => setHasSibling(true)}>
							{t("common.yes")}
						</ToggleBtn>
						<ToggleBtn selected={hasSibling === false} onClick={() => setHasSibling(false)}>
							{t("common.no")}
						</ToggleBtn>
					</div>
					{hasSibling && (
						<input
							type="text"
							value={siblingName}
							onChange={(e) => setSiblingName(e.target.value)}
							placeholder={t("enrollment.stepExtra.siblingNamePlaceholder")}
							className="form-input mt-3"
						/>
					)}
				</div>
				<div>
					<p className="mb-2 text-sm font-medium text-gray-800">
						{t("enrollment.stepExtra.coachChildQuestion", { article, name: athleteName })}
					</p>
					<div className="flex gap-3">
						<ToggleBtn selected={isCoachChild === true} onClick={() => setIsCoachChild(true)}>
							{t("common.yes")}
						</ToggleBtn>
						<ToggleBtn selected={isCoachChild === false} onClick={() => setIsCoachChild(false)}>
							{t("common.no")}
						</ToggleBtn>
					</div>
				</div>
			</div>
			<NavButtons onBack={onBack} onNext={onNext} canProceed={canProceed} />
		</div>
	);
}
