import type { ReactNode } from "react";
import type { LetterContent } from "@/api/letters";
import { Field, FormSection, TextAreaField } from "@/components/form";
import { DateInput } from "@/components/form/DateInput";
import { HtmlContent, ToggleSwitch } from "@/components/ui";
import { RichTextEditor } from "@/components/ui/RichTextEditor";
import { t } from "@/i18n";
import { detectFields } from "./letterContent";

interface LetterContentFormProps {
	content: LetterContent;
	onChange: (content: LetterContent) => void;
	/** The document's date; templates have none. */
	date?: { value: string; onChange: (value: string) => void };
	/** Who signs when the content names nobody, from Configurações. */
	defaultSigner: string;
	disabled?: boolean;
	/** Put before the header, e.g. the template's blanks. */
	before?: ReactNode;
}

const CARD = "rounded-xl border border-border bg-surface p-5 [&>div]:mb-0";

/**
 * The parts of an ofício around and including its text, each block with a switch to leave it off
 * the page. Shared by the document and the template editors.
 */
export function LetterContentForm({
	content,
	onChange,
	date,
	defaultSigner,
	disabled = false,
	before,
}: Readonly<LetterContentFormProps>) {
	function update(patch: Partial<LetterContent>) {
		const next = { ...content, ...patch };
		onChange({ ...next, fields: detectFields(next) });
	}

	return (
		<div className="space-y-4">
			{before}
			<section className={CARD}>
				<FormSection title={t("admin.letters.editor.headerSection")}>
					<div className="space-y-4">
						<Toggled
							label={t("admin.letters.editor.showRecipient")}
							checked={content.showRecipient}
							onChange={(showRecipient) => update({ showRecipient })}
							disabled={disabled}
						>
							<TextAreaField
								label={t("admin.letters.editor.recipient")}
								value={content.recipient ?? ""}
								onChange={(recipient) => update({ recipient })}
								disabled={disabled}
								maxLength={2000}
							/>
						</Toggled>
						<Toggled
							label={t("admin.letters.editor.showDate")}
							checked={content.showDate}
							onChange={(showDate) => update({ showDate })}
							disabled={disabled}
						>
							{date && (
								<label className="block">
									<span className="text-label mb-1 block text-on-surface-variant">
										{t("admin.letters.editor.date")}
									</span>
									<DateInput
										className="form-input"
										value={date.value}
										onChange={(e) => date.onChange(e.target.value)}
										disabled={disabled}
										required
									/>
								</label>
							)}
						</Toggled>
						<Toggled
							label={t("admin.letters.editor.showSubject")}
							checked={content.showSubject}
							onChange={(showSubject) => update({ showSubject })}
							disabled={disabled}
						>
							<Field
								label={t("admin.letters.editor.subject")}
								value={content.subject ?? ""}
								onChange={(subject) => update({ subject })}
								editing={!disabled}
								maxLength={300}
							/>
						</Toggled>
					</div>
				</FormSection>
			</section>

			<section className={CARD}>
				<FormSection title={t("admin.letters.editor.bodySection")}>
					{disabled ? (
						<HtmlContent html={content.bodyHtml} />
					) : (
						<>
							<RichTextEditor
								value={content.bodyHtml}
								onChange={(bodyHtml) => update({ bodyHtml })}
							/>
							<p className="mt-2 text-xs text-text-light">
								{t("admin.letters.editor.fieldsHint", { example: "{{nome_do_campo}}" })}
							</p>
						</>
					)}
				</FormSection>
			</section>

			<section className={CARD}>
				<FormSection title={t("admin.letters.editor.closingSection")}>
					<div className="space-y-4">
						<Toggled
							label={t("admin.letters.editor.showClosing")}
							checked={content.showClosing}
							onChange={(showClosing) => update({ showClosing })}
							disabled={disabled}
						>
							<Field
								label={t("admin.letters.editor.closing")}
								value={content.closing ?? ""}
								onChange={(closing) => update({ closing })}
								editing={!disabled}
								maxLength={300}
							/>
						</Toggled>
						<Toggled
							label={t("admin.letters.editor.showSignature")}
							checked={content.showSignature}
							onChange={(showSignature) => update({ showSignature })}
							disabled={disabled}
						>
							<div className="grid gap-4 sm:grid-cols-2">
								<Field
									label={t("admin.letters.editor.signerName")}
									value={content.signerName ?? ""}
									placeholder={defaultSigner}
									onChange={(signerName) => update({ signerName: signerName || null })}
									editing={!disabled}
									maxLength={200}
								/>
								<Field
									label={t("admin.letters.editor.signerRole")}
									value={content.signerRole ?? ""}
									onChange={(signerRole) => update({ signerRole: signerRole || null })}
									editing={!disabled}
									maxLength={200}
								/>
							</div>
							{!disabled && (
								<p className="mt-2 text-xs text-text-light">
									{t("admin.letters.editor.signerHint", { name: defaultSigner || "—" })}
								</p>
							)}
						</Toggled>
					</div>
				</FormSection>
			</section>
		</div>
	);
}

interface ToggledProps {
	label: string;
	checked: boolean;
	onChange: (checked: boolean) => void;
	disabled: boolean;
	children: ReactNode;
}

/** A block that can be left off the page: its switch, and its inputs while it is on. */
function Toggled({ label, checked, onChange, disabled, children }: Readonly<ToggledProps>) {
	return (
		<div className="space-y-2">
			<div className="flex items-center justify-between gap-3">
				<span className="text-sm text-on-surface">{label}</span>
				<ToggleSwitch
					checked={checked}
					onChange={onChange}
					aria-label={label}
					disabled={disabled}
					size="md"
				/>
			</div>
			{checked && children}
		</div>
	);
}
