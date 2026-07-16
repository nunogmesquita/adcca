import { useState } from "react";
import { createCoach } from "../../../api/admin";
import { validateNif } from "../../enrollment/enrollment.utils";

const SPECIALITIES = ["Futsal", "Voleibol", "Xadrez", "Dança", "Hoopi", "Prolongamento"];

interface CreateCoachFormProps {
	onSave: (id: string) => void;
	onCancel: () => void;
}

export function CreateCoachForm({ onSave, onCancel }: CreateCoachFormProps) {
	const [name, setName] = useState("");
	const [birthDate, setBirthDate] = useState("");
	const [phone, setPhone] = useState("");
	const [email, setEmail] = useState("");
	const [nif, setNif] = useState("");
	const [cc, setCc] = useState("");
	const [selectedSpecialities, setSelectedSpecialities] = useState<string[]>([]);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	function toggleSpeciality(s: string) {
		setSelectedSpecialities((prev) =>
			prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s],
		);
	}

	function hasValidationErrors(): boolean {
		if (phone && !/^9\d{8}$/.test(phone)) return true;
		if (email && !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email)) return true;
		if (nif && !validateNif(nif)) return true;
		return false;
	}

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (hasValidationErrors()) {
			setError("Existem campos com erros de validação.");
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
			});
			onSave(coach.id);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao criar treinador");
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
					← Voltar à equipa técnica
				</button>
			</div>

			<div className="mb-6">
				<h1 className="font-heading text-2xl font-semibold text-gray-800">Novo treinador</h1>
			</div>

			{error && (
				<div className="mb-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">
					{error}
				</div>
			)}

			<form onSubmit={handleSubmit} className="space-y-6">
				<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
					<Field label="Nome *" value={name} onChange={setName} required />
					<Field label="Data de nascimento" value={birthDate} type="date" onChange={setBirthDate} />
					<Field
						label="Contacto"
						value={phone}
						onChange={setPhone}
						maxLength={9}
						validate={(v) => /^9\d{8}$/.test(v)}
						errorMessage="Contacto inválido (9 dígitos, começando por 9)"
					/>
					<Field
						label="Email"
						value={email}
						type="email"
						onChange={setEmail}
						validate={(v) => /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(v)}
						errorMessage="Email inválido"
					/>
					<Field
						label="NIF"
						value={nif}
						onChange={setNif}
						maxLength={9}
						validate={validateNif}
						errorMessage="NIF inválido"
					/>
					<Field label="CC" value={cc} onChange={setCc} maxLength={12} />
				</div>

				<div>
					<p className="text-xs font-medium text-text-light mb-2">Especialidades</p>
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
					<button
						type="submit"
						disabled={loading}
						className="rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-50 cursor-pointer"
					>
						{loading ? "A guardar..." : "Criar treinador"}
					</button>
					<button
						type="button"
						onClick={onCancel}
						className="rounded-lg border border-border px-5 py-2 text-sm font-medium text-text hover:bg-bg-light cursor-pointer"
					>
						Cancelar
					</button>
				</div>
			</form>
		</div>
	);
}

function Field({
	label,
	value,
	type = "text",
	onChange,
	maxLength,
	validate,
	errorMessage,
	required,
}: {
	label: string;
	value: string;
	type?: string;
	onChange: (v: string) => void;
	maxLength?: number;
	validate?: (v: string) => boolean;
	errorMessage?: string;
	required?: boolean;
}) {
	const showError = value && validate && !validate(value);
	return (
		<div>
			<label className="text-xs font-medium text-text-light mb-1 block">
				{label}
				<input
					type={type}
					value={value}
					onChange={(e) => onChange(e.target.value)}
					maxLength={maxLength}
					required={required}
					className={`mt-1 w-full rounded border bg-white px-3 py-1.5 text-sm font-normal text-gray-800 focus:border-primary focus:outline-none ${showError ? "border-red-400" : "border-border"}`}
				/>
			</label>
			{showError && errorMessage && (
				<span className="mt-1 block text-xs text-red-500">{errorMessage}</span>
			)}
		</div>
	);
}
