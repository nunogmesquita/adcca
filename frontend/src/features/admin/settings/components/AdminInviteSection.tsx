import type React from "react";
import { useState } from "react";
import { inviteAdmin } from "@/api/admin";
import { Button } from "@/components/ui";
import { Feedback } from "./Feedback";

export function AdminInviteSection() {
	const [email, setEmail] = useState("");
	const [loading, setLoading] = useState(false);
	const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		setLoading(true);
		setMsg(null);
		try {
			await inviteAdmin(email.trim());
			setMsg({ ok: true, text: `Convite enviado para ${email.trim()}.` });
			setEmail("");
		} catch (err) {
			setMsg({ ok: false, text: err instanceof Error ? err.message : "Erro ao enviar convite." });
		}
		setLoading(false);
	}

	return (
		<section className="rounded-xl border border-border bg-white p-6 shadow-sm">
			<h2 className="mb-1 text-sm font-semibold text-gray-700">Administradores</h2>
			<p className="mb-4 text-xs text-text-light">Introduza o e-mail da pessoa a convidar.</p>
			<form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
				<input
					id="invite-email"
					type="email"
					required
					value={email}
					onChange={(e) => setEmail(e.target.value)}
					placeholder="nome@exemplo.com"
					className="form-input flex-1"
				/>
				<Button type="submit" loading={loading} loadingText="A enviar..." disabled={!email.trim()}>
					Convidar administrador
				</Button>
			</form>
			{msg && (
				<div className="mt-3">
					<Feedback ok={msg.ok} text={msg.text} />
				</div>
			)}
		</section>
	);
}
