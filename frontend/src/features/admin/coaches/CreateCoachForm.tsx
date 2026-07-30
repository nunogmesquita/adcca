import type React from "react";
import { useState } from "react";
import { createCoach } from "@/api/admin.ts";
import { Field } from "@/components/form";
import { Button } from "@/components/ui";
import { t } from "@/i18n";
import {
	validationMessages as msg,
	validateEmail,
	validateNif,
	validatePhone,
} from "@/utils/validation";

const SPECIALITIES = ["Futsal", "Voleibol", "Xadrez", "Dança", "Hoopi", "Prolongamento"];

interface CreateCoachFormProps {
	onSave: (id: string) => void;
	onCancel: () => void;
}

export function CreateCoachForm({ onSave, onCancel }: Readonly<CreateCoachFormProps>) {
	const [name, setName] = useState("");
	const [birthDate, setBirthDate] = useState("");
	const [phone, setPhone] = useState("");
	const [email, setEmail] = useState("");
	const [nif, setNif] = useState("");
	const [cc, setCc] = useState("");
	const [selectedSpecialities, setSelectedSpecialities] = useState<string[]>([]);
	const [monthlyPayment, setMonthlyPayment] = useState("");
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	function toggleSpeciality(s: string) {
		setSelectedSpecialities((prev) =>
			prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s],
		);
	}

	function hasValidationErrors(): boolean {
		if (phone && !validatePhone(phone)) return true;
		if (email && !validateEmail(email)) return true;
		if (nif && !validateNif(nif)) return true;
		return false;
	}

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		if (hasValidationErrors()) {
			setError(msg.formHasErrors);
			return;
		}
		setLoading(true);
		setError(null);
		try {
			const coach = await createCoach({
				name,
				birthDate: birthDate || undefined,
				specialities: selectedSpecialities,
				phone: phone || undefined,
				email: email || undefined,
				monthlyPayment: monthlyPayment ? Number(monthlyPayment) : null,
			});
			onSave(coach.id);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("admin.coaches.form.errorCreate"));
		} finally {
			setLoading(false);
		}
	}

	return (
		<div className="max-w-2xl">
			<div className="flex items-center justify-between mb-6">
				<button
					type="button"
					onClick={onCancel}
					className="text-sm text-primary hover:underline cursor-pointer"
				>
					← {t("admin.coaches.backToList")}
				</button>
			</div>

			<div className="mb-6">
				<h1 className="font-heading text-2xl font-semibold text-gray-800">
					{t("admin.coaches.form.title")}
				</h1>
			</div>

			{error && (
				<div className="mb-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">
					{error}
				</div>
			)}

			<form onSubmit={handleSubmit} className="space-y-6">
				<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
					<Field label="Nome" value={name} onChange={setName} required />
					<Field label="Data de nascimento" value={birthDate} type="date" onChange={setBirthDate} />
					<Field
						label="Contacto"
						value={phone}
						onChange={setPhone}
						maxLength={9}
						digitsOnly
						validate={validatePhone}
						errorMessage={msg.invalidPhone}
					/>
					<Field
						label="Email"
						value={email}
						type="email"
						onChange={setEmail}
						validate={validateEmail}
						errorMessage={msg.invalidEmail}
					/>
					<Field
						label="NIF"
						value={nif}
						onChange={setNif}
						maxLength={9}
						digitsOnly
						validate={validateNif}
						errorMessage={msg.invalidNif}
					/>
					<Field label="CC" value={cc} onChange={setCc} maxLength={12} />
					<Field
						label="Honorário mensal (€)"
						value={monthlyPayment}
						type="number"
						onChange={setMonthlyPayment}
					/>
				</div>

				<div>
					<p className="text-xs font-medium text-text-light mb-2">
						{t("admin.coaches.form.specialitiesLabel")}
					</p>
					<div className="flex flex-wrap gap-2">
						{SPECIALITIES.map((s) => (
							<button
								key={s}
								type="button"
								onClick={() => toggleSpeciality(s)}
								className={`rounded-full border px-3 py-1 text-xs font-medium cursor-pointer transition ${
									selectedSpecialities.includes(s)
										? "border-primary bg-primary/10 text-primary"
										: "border-border text-text-light hover:bg-bg-light"
								}`}
							>
								{s}
							</button>
						))}
					</div>
				</div>

				<div className="flex gap-3">
					<Button type="submit" loading={loading} loadingText={t("common.saving")}>
						{t("admin.coaches.form.createBtn")}
					</Button>
					<Button variant="outline" onClick={onCancel}>
						{t("common.cancel")}
					</Button>
				</div>
			</form>
		</div>
	);
}
