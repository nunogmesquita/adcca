import { Field } from "@/components/form";
import { NavButtons } from "../components/NavButtons";
import { feriasTexts as t } from "../feriasDesportivas.texts";

interface StepParentInfoProps {
	name: string;
	setName: (v: string) => void;
	email: string;
	setEmail: (v: string) => void;
	phone: string;
	setPhone: (v: string) => void;
	onBack: () => void;
	onNext: () => void;
}

export function StepParentInfo({
	name,
	setName,
	email,
	setEmail,
	phone,
	setPhone,
	onBack,
	onNext,
}: Readonly<StepParentInfoProps>) {
	const emailValid = email === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
	const phoneValid = phone === "" || /^9\d{8}$/.test(phone);
	const canProceed =
		name.trim().length > 0 && emailValid && email.length > 0 && phoneValid && phone.length > 0;

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">{t.stepParent.title}</h2>
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<Field label="Nome" value={name} onChange={setName} required colSpan={2} />
				<Field
					label="Email"
					value={email}
					type="email"
					onChange={setEmail}
					required
					validate={(v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)}
					errorMessage="Email inválido"
				/>
				<Field
					label="Contacto"
					value={phone}
					onChange={setPhone}
					required
					digitsOnly
					maxLength={9}
					validate={(v) => /^9\d{8}$/.test(v)}
					errorMessage="Contacto inválido (9 dígitos, começando por 9)"
				/>
			</div>
			<NavButtons onBack={onBack} onNext={onNext} canProceed={canProceed} />
		</div>
	);
}
