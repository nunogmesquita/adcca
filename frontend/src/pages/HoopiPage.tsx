import { Link } from "react-router-dom";

export function HoopiPage() {
	return (
		<div>
			<section className="bg-primary bg-[url('/images/hoopi.svg')] bg-cover bg-center py-12 text-center">
				<div className="container">
					<h1 className="font-display text-5xl font-semibold text-white">Hoopi</h1>
					<p className="mt-2 font-heading text-base text-white/80">
						Programa de Desenvolvimento Integral — quartas-feiras à tarde
					</p>
				</div>
			</section>

			<section className="py-12">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-3">
						<p className="text-sm leading-relaxed text-text">
							O Programa de Desenvolvimento Integral (Hoopi), constitui-se como uma
							parte fundamental da Associação Desportiva do Colégio das Caldinhas
							(ADCCA), integrado no Projeto Educativo do Colégio das Caldinhas.
							Procura potenciar aprendizagens e fomentar valores que complementem as
							vivências curriculares.
						</p>
						<p className="text-sm leading-relaxed text-text">
							Destinam-se a crianças com idades compreendidas entre os 6 e os 12
							anos, sejam elas alunos do 1.º e 2.º CEB do INA ou escolas da
							comunidade envolvente. Têm inscrição obrigatória com uma fidelização
							mínima de um período escolar e desenvolvem-se às quartas-feiras à
							tarde, entre as 15h e as 17h.
						</p>
						<p className="text-sm leading-relaxed text-text">
							Atualmente, fazem parte da oferta formativa as seguintes atividades:
						</p>
						<ul className="ml-5 list-disc space-y-1 text-sm text-text">
							<li>Patinagem</li>
							<li>Ténis</li>
							<li>Xadrez</li>
						</ul>
					</div>
				</div>
			</section>

			<section className="pb-12">
				<div className="container">
					<div className="mx-auto max-w-xl rounded-xl border border-border bg-bg-light p-8 text-center">
						<h3 className="font-heading text-xl font-semibold text-gray-800">
							Interessado no Hoopi?
						</h3>
						<p className="mt-2 text-sm text-text-light">
							Consulte os horários e atividades disponíveis.
						</p>
						<Link
							to="/horarios"
							className="mt-5 inline-block rounded-lg bg-secondary px-7 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-secondary-dark"
						>
							Ver horários do Hoopi
						</Link>
					</div>
				</div>
			</section>
		</div>
	);
}
