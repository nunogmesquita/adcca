import { type SubmitEvent, useState } from "react";
import { API_BASE_URL } from "@/api/authFetch";
import { Button } from "@/components/ui";
import { pt, t } from "@/i18n";

interface ContactFormData {
	name: string;
	email: string;
	phone: string;
	message: string;
}

type FormStatus = "idle" | "submitting" | "success" | "error";

interface ContactFormProps {
	/** Subject sent to the API (e.g. "Contacto Geral", "Festas de Aniversário") */
	subject?: string;
	/** Translation key prefix – "pages.contacts" or "pages.birthdays" */
	translationPrefix?: "pages.contacts" | "pages.birthdays";
}

export function ContactForm({
	subject = t("components.contactForm.defaultSubject"),
	translationPrefix = "pages.contacts",
}: ContactFormProps = {}) {
	const [form, setForm] = useState<ContactFormData>({
		name: "",
		email: "",
		phone: "",
		message: "",
	});
	const [status, setStatus] = useState<FormStatus>("idle");

	const isValid = form.name.trim() !== "" && form.phone.trim() !== "";

	// Resolve translations based on prefix
	const translations =
		translationPrefix === "pages.birthdays" ? pt.pages.birthdays : pt.pages.contacts;

	function tk(key: string) {
		return t(`${translationPrefix}.${key}` as never);
	}

	function handleChange(field: keyof ContactFormData, value: string) {
		setForm((prev) => ({ ...prev, [field]: value }));
	}

	async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
		e.preventDefault();
		if (!isValid) return;

		setStatus("submitting");
		try {
			const response = await fetch(`${API_BASE_URL}/api/v1/contact`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					name: form.name.trim(),
					email: form.email.trim() || null,
					phone: form.phone.trim(),
					message: form.message.trim(),
					subject,
				}),
			});
			if (!response.ok) {
				throw new Error(`Failed: ${response.status}`);
			}
			setStatus("success");
		} catch {
			setStatus("error");
		}
	}

	if (status === "success") {
		return (
			<section className="bg-surface py-20">
				<div className="container">
					<div className="mx-auto max-w-2xl text-center">
						<span className="material-symbols-outlined mb-4 text-[48px] text-primary">
							check_circle
						</span>
						<p className="text-headline-sm text-on-surface">{tk("contactSuccess")}</p>
					</div>
				</div>
			</section>
		);
	}

	return (
		<section className="bg-surface py-20">
			<div className="container">
				<div className="mx-auto max-w-2xl">
					<div className="mb-10 text-center">
						<h2 className="text-headline-lg text-on-surface">{tk("contactTitle")}</h2>
						<p className="text-body-md mt-2 text-on-surface-variant">{tk("contactSubtitle")}</p>
					</div>

					<form onSubmit={handleSubmit} className="space-y-5">
						{/* Name */}
						<div>
							<label className="block">
								<span className="text-label-caps mb-1 block text-on-surface-variant">
									{tk("contactName")}
									<span className="text-primary"> *</span>
								</span>
								<input
									type="text"
									value={form.name}
									onChange={(e) => handleChange("name", e.target.value)}
									placeholder={translations.contactNamePlaceholder}
									required
									className="mt-1 w-full border border-outline bg-surface px-3 py-2.5 text-sm text-on-surface transition focus:border-primary focus:outline-none"
								/>
							</label>
						</div>

						{/* Email */}
						<div>
							<label className="block">
								<span className="text-label-caps mb-1 block text-on-surface-variant">
									{tk("contactEmail")}
								</span>
								<input
									type="email"
									value={form.email}
									onChange={(e) => handleChange("email", e.target.value)}
									placeholder={translations.contactEmailPlaceholder}
									className="mt-1 w-full border border-outline bg-surface px-3 py-2.5 text-sm text-on-surface transition focus:border-primary focus:outline-none"
								/>
							</label>
						</div>

						{/* Phone */}
						<div>
							<label className="block">
								<span className="text-label-caps mb-1 block text-on-surface-variant">
									{tk("contactPhone")}
									<span className="text-primary"> *</span>
								</span>
								<input
									type="tel"
									value={form.phone}
									onChange={(e) => handleChange("phone", e.target.value)}
									placeholder={translations.contactPhonePlaceholder}
									required
									className="mt-1 w-full border border-outline bg-surface px-3 py-2.5 text-sm text-on-surface transition focus:border-primary focus:outline-none"
								/>
							</label>
						</div>

						{/* Message */}
						<div>
							<label className="block">
								<span className="text-label-caps mb-1 block text-on-surface-variant">
									{tk("contactMessage")}
								</span>
								<textarea
									value={form.message}
									onChange={(e) => handleChange("message", e.target.value)}
									placeholder={translations.contactMessagePlaceholder}
									rows={4}
									className="mt-1 w-full resize-y border border-outline bg-surface px-3 py-2.5 text-sm text-on-surface transition focus:border-primary focus:outline-none"
								/>
							</label>
						</div>

						{status === "error" && (
							<p className="text-body-sm text-primary">{tk("contactError")}</p>
						)}

						<Button
							type="submit"
							variant="primary"
							size="lg"
							loading={status === "submitting"}
							loadingText={translations.contactSubmitting}
							disabled={!isValid}
							className="w-full"
						>
							{tk("contactSubmit")}
						</Button>
					</form>

					{/* Direct contact info */}
					<div className="mt-12 border-t border-outline pt-8 text-center">
						<h3 className="text-label-caps mb-4 text-on-surface">{tk("contactDirectTitle")}</h3>
						<div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center sm:gap-8">
							<a
								href={`mailto:${translations.contactEmail2}`}
								className="text-body-md flex items-center gap-2 text-on-surface-variant transition hover:text-primary"
							>
								<span className="material-symbols-outlined text-[18px]">mail</span>
								{translations.contactEmail2}
							</a>
							<a
								href={`tel:${translations.contactPhone1.replace(/\s/g, "")}`}
								className="text-body-md flex items-center gap-2 text-on-surface-variant transition hover:text-primary"
							>
								<span className="material-symbols-outlined text-[18px]">call</span>
								{translations.contactPhone1}
							</a>
						</div>
					</div>
				</div>
			</div>
		</section>
	);
}
