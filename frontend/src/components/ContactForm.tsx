import { type SubmitEvent, useId, useState } from "react";
import { sendContactMessage } from "@/api/contact";
import { Button, ButtonLink, Section } from "@/components/ui";
import { pt, t } from "@/i18n";
import { telUrl, whatsAppUrl } from "@/utils/contactLinks";

interface ContactFormData {
	name: string;
	email: string;
	phone: string;
	message: string;
}

type FormStatus = "idle" | "submitting" | "success" | "error";

/** Page copy the form uses; everything else (labels, buttons, messages) is shared. */
const PAGE_COPY = {
	"pages.contacts": pt.pages.contacts,
	"pages.birthdays": pt.pages.birthdays,
	"pages.rental": pt.pages.rental,
} as const;

/** The association's email and main phone, shared with the Contactos page cards. */
const { email: contactEmail, phone1: contactPhone } = pt.pages.contacts;

interface ContactFormProps {
	/** Subject sent to the API (e.g. "Contacto Geral", "Festas de Aniversário") */
	subject?: string;
	/** Which page's title, intro, message hint and WhatsApp message to use */
	translationPrefix?: keyof typeof PAGE_COPY;
	/** A booking request means nothing without its date and time, so the message is required. */
	messageRequired?: boolean;
}

/**
 * "Fala connosco" band: direct ways to reach the club beside a short message form. The message
 * goes to the club by email; name and phone are required, and the message too on booking pages.
 */
export function ContactForm({
	subject = t("components.contactForm.defaultSubject"),
	translationPrefix = "pages.contacts",
	messageRequired = false,
}: ContactFormProps = {}) {
	const page = PAGE_COPY[translationPrefix];
	const [form, setForm] = useState<ContactFormData>({
		name: "",
		email: "",
		phone: "",
		message: "",
	});
	const [status, setStatus] = useState<FormStatus>("idle");
	const ids = useId();

	const isValid =
		form.name.trim() !== "" &&
		form.phone.trim() !== "" &&
		(!messageRequired || form.message.trim() !== "");

	function handleChange(field: keyof ContactFormData, value: string) {
		setForm((prev) => ({ ...prev, [field]: value }));
	}

	async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
		e.preventDefault();
		if (!isValid) return;

		setStatus("submitting");
		try {
			await sendContactMessage({
				name: form.name.trim(),
				email: form.email.trim() || null,
				phone: form.phone.trim(),
				message: form.message.trim(),
				subject,
			});
			setStatus("success");
		} catch {
			setStatus("error");
		}
	}

	return (
		<Section tone="dim">
			<div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-16">
				{/* Direct contacts */}
				<div className="lg:col-span-5">
					<h2 className="text-headline-xl text-on-surface">{page.contactTitle}</h2>
					<p className="text-body-lg mt-3 text-on-surface-variant">{page.contactSubtitle}</p>
					<div className="mt-8 flex flex-col gap-3">
						<ButtonLink
							to={whatsAppUrl(contactPhone, page.whatsAppMessage)}
							size="lg"
							className="sm:self-start"
						>
							<span className="material-symbols-outlined text-[20px]" aria-hidden="true">
								chat
							</span>
							{t("components.contactForm.whatsAppCta")}
						</ButtonLink>
						<a
							href={telUrl(contactPhone)}
							className="text-body-md flex min-h-11 items-center gap-3 text-on-surface hover:text-primary"
						>
							<span
								className="material-symbols-outlined text-[20px] text-primary"
								aria-hidden="true"
							>
								call
							</span>
							{contactPhone}
						</a>
						<a
							href={`mailto:${contactEmail}`}
							className="text-body-md flex min-h-11 items-center gap-3 text-on-surface hover:text-primary"
						>
							<span
								className="material-symbols-outlined text-[20px] text-primary"
								aria-hidden="true"
							>
								mail
							</span>
							{contactEmail}
						</a>
					</div>
				</div>

				{/* Message form */}
				<div className="border-t-4 border-primary bg-surface p-6 md:p-8 lg:col-span-7">
					{status === "success" ? (
						<div role="status" className="flex flex-col items-start gap-3 py-6">
							<span
								className="material-symbols-outlined text-[40px] text-status-success-text"
								aria-hidden="true"
							>
								check_circle
							</span>
							<p className="text-headline-sm text-on-surface">
								{t("components.contactForm.success")}
							</p>
						</div>
					) : (
						<form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
							<h3 className="text-headline-sm text-on-surface">
								{t("components.contactForm.formTitle")}
							</h3>
							<div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
								<FormRow id={`${ids}-name`} label={t("components.contactForm.name")}>
									<input
										id={`${ids}-name`}
										type="text"
										autoComplete="name"
										value={form.name}
										onChange={(e) => handleChange("name", e.target.value)}
										required
										className="form-input min-h-11 text-base"
									/>
								</FormRow>
								<FormRow id={`${ids}-phone`} label={t("components.contactForm.phone")}>
									<input
										id={`${ids}-phone`}
										type="tel"
										inputMode="tel"
										autoComplete="tel"
										value={form.phone}
										onChange={(e) => handleChange("phone", e.target.value)}
										required
										className="form-input min-h-11 text-base"
									/>
								</FormRow>
							</div>
							<FormRow id={`${ids}-email`} label={t("components.contactForm.email")} optional>
								<input
									id={`${ids}-email`}
									type="email"
									autoComplete="email"
									value={form.email}
									onChange={(e) => handleChange("email", e.target.value)}
									className="form-input min-h-11 text-base"
								/>
							</FormRow>
							<FormRow
								id={`${ids}-message`}
								label={t("components.contactForm.message")}
								hint={page.contactMessagePlaceholder}
								optional={!messageRequired}
							>
								<textarea
									id={`${ids}-message`}
									required={messageRequired}
									value={form.message}
									onChange={(e) => handleChange("message", e.target.value)}
									rows={4}
									aria-describedby={`${ids}-message-hint`}
									className="form-input resize-y text-base"
								/>
							</FormRow>

							{status === "error" && (
								<p role="alert" className="text-body-sm text-status-danger-text">
									{t("components.contactForm.error")}
								</p>
							)}

							<Button
								type="submit"
								size="lg"
								loading={status === "submitting"}
								loadingText={t("components.contactForm.submitting")}
								disabled={!isValid}
								className="sm:self-start"
							>
								{t("components.contactForm.submit")}
							</Button>
						</form>
					)}
				</div>
			</div>
		</Section>
	);
}

function FormRow({
	id,
	label,
	hint,
	optional = false,
	children,
}: Readonly<{
	id: string;
	label: string;
	hint?: string;
	optional?: boolean;
	children: React.ReactNode;
}>) {
	return (
		<div className="flex flex-col gap-1.5">
			<label htmlFor={id} className="text-label text-on-surface">
				{label}
				{optional && (
					<span className="font-normal text-text-muted">
						{" "}
						{t("components.contactForm.optional")}
					</span>
				)}
			</label>
			{children}
			{hint && (
				<p id={`${id}-hint`} className="text-body-sm text-text-muted">
					{hint}
				</p>
			)}
		</div>
	);
}
