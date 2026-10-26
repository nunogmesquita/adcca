import { type SubmitEvent, useState } from "react";
import { sendContactMessage } from "@/api/contact";
import {
	type ChoiceCardOption,
	ChoiceCards,
	ConsentCheckbox,
	FormField,
	FormStep,
	useFormStep,
} from "@/components/form";
import { Button } from "@/components/ui";
import { t } from "@/i18n";
import { validateEmail } from "@/utils/validation";

type Role = "COACH" | "MONITOR";

const ROLES: readonly ChoiceCardOption<Role>[] = [
	{
		value: "COACH",
		label: t("pages.recruitment.roleCoach"),
		description: t("pages.recruitment.roleCoachDescription"),
		icon: "sports",
	},
	{
		value: "MONITOR",
		label: t("pages.recruitment.roleMonitor"),
		description: t("pages.recruitment.roleMonitorDescription"),
		icon: "wb_sunny",
	},
];

/** The email subject tells the club at a glance which role the application is for. */
const SUBJECTS: Record<Role, string> = {
	COACH: t("pages.recruitment.subjectCoach"),
	MONITOR: t("pages.recruitment.subjectMonitor"),
};

type FormStatus = "idle" | "submitting" | "success" | "error";

/**
 * Application to work at the club as a coach or holiday monitor. It goes to the club by email
 * through the contact form endpoint, with the role in the subject.
 */
export function RecruitmentForm() {
	const [status, setStatus] = useState<FormStatus>("idle");

	return (
		<div className="border-t-4 border-primary bg-surface p-6 md:p-8">
			{status === "success" ? (
				<div role="status" className="flex flex-col items-start gap-3 py-6">
					<span
						className="material-symbols-outlined text-[40px] text-status-success-text"
						aria-hidden="true"
					>
						check_circle
					</span>
					<p className="text-headline-sm text-on-surface">{t("pages.recruitment.success")}</p>
				</div>
			) : (
				<FormStep title={t("pages.recruitment.formTitle")}>
					<RecruitmentFields status={status} onStatus={setStatus} />
				</FormStep>
			)}
		</div>
	);
}

function RecruitmentFields({
	status,
	onStatus,
}: Readonly<{ status: FormStatus; onStatus: (status: FormStatus) => void }>) {
	const step = useFormStep();
	const [role, setRole] = useState<Role | null>(null);
	const [name, setName] = useState("");
	const [phone, setPhone] = useState("");
	const [email, setEmail] = useState("");
	const [aboutYou, setAboutYou] = useState("");
	const [consent, setConsent] = useState(false);

	const showErrors = step?.showErrors ?? false;
	const emailInvalid = email.trim() !== "" && !validateEmail(email.trim());
	const isValid =
		role !== null && name.trim() !== "" && phone.trim() !== "" && !emailInvalid && consent;

	async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
		e.preventDefault();
		if (!isValid || role === null) {
			step?.markAttempted();
			return;
		}

		onStatus("submitting");
		try {
			await sendContactMessage({
				name: name.trim(),
				email: email.trim() || null,
				phone: phone.trim(),
				message: aboutYou.trim(),
				subject: SUBJECTS[role],
			});
			onStatus("success");
		} catch {
			onStatus("error");
		}
	}

	return (
		<form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
			<ChoiceCards
				legend={t("pages.recruitment.roleLegend")}
				name="recruitment-role"
				options={ROLES}
				value={role}
				onChange={setRole}
				required
				error={showErrors && role === null ? t("components.formField.chooseOne") : null}
			/>
			<div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
				<FormField label={t("pages.recruitment.name")} missing={name.trim() === ""}>
					{(control) => (
						<input
							{...control}
							type="text"
							autoComplete="name"
							value={name}
							onChange={(e) => setName(e.target.value)}
							maxLength={255}
							className="form-input min-h-11 text-base"
						/>
					)}
				</FormField>
				<FormField label={t("pages.recruitment.phone")} missing={phone.trim() === ""}>
					{(control) => (
						<input
							{...control}
							type="tel"
							inputMode="tel"
							autoComplete="tel"
							value={phone}
							onChange={(e) => setPhone(e.target.value)}
							maxLength={20}
							className="form-input min-h-11 text-base"
						/>
					)}
				</FormField>
			</div>
			<FormField
				label={t("pages.recruitment.email")}
				optional
				error={showErrors && emailInvalid ? t("pages.recruitment.emailInvalid") : null}
			>
				{(control) => (
					<input
						{...control}
						type="email"
						autoComplete="email"
						value={email}
						onChange={(e) => setEmail(e.target.value)}
						maxLength={255}
						className="form-input min-h-11 text-base"
					/>
				)}
			</FormField>
			<FormField
				label={t("pages.recruitment.aboutYou")}
				hint={t("pages.recruitment.aboutYouHint")}
				optional
			>
				{(control) => (
					<textarea
						{...control}
						value={aboutYou}
						onChange={(e) => setAboutYou(e.target.value)}
						rows={5}
						maxLength={2000}
						className="form-input resize-y text-base"
					/>
				)}
			</FormField>
			<ConsentCheckbox checked={consent} onChange={setConsent}>
				{t("pages.recruitment.consent")}
			</ConsentCheckbox>

			{status === "error" && (
				<p role="alert" className="text-body-sm text-status-danger-text">
					{t("pages.recruitment.error")}
				</p>
			)}

			<Button
				type="submit"
				size="lg"
				loading={status === "submitting"}
				loadingText={t("components.contactForm.submitting")}
				className="sm:self-start"
			>
				{t("pages.recruitment.submit")}
			</Button>
		</form>
	);
}
