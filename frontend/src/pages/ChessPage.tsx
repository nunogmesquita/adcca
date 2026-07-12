import { Link } from "react-router-dom";

export function ChessPage() {
	return (
		<div>
			<section className="bg-primary bg-[url('/images/xadrez.svg')] bg-cover bg-center py-12 text-center">
				<div className="container">
					<h1 className="font-display text-5xl font-semibold text-white">Xadrez</h1>
					<p className="mt-2 font-heading text-base text-white/80">
						Iniciação e competição — do 1.º ao 12.º ano
					</p>
				</div>
			</section>

			<section className="py-12">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-3">
						<p className="text-sm leading-relaxed text-text">
							O Xadrez foi a terceira modalidade a fazer parte da ADCCA. Na época de
							2014/2015, a Direção da ADCCA, sempre em estreita ligação com o
							Colégio das Caldinhas, decidiu dar um passo importante na criação de um
							grupo de atletas com participação regular em torneios de desporto
							escolar, torneios organizados pelas cidades limítrofes do Colégio e
							competições organizadas pelos colégios da Companhia de Jesus.
						</p>
						<p className="text-sm leading-relaxed text-text">
							Com atletas dos 6 aos 18 anos e com um grande envolvimento das
							respetivas famílias, o Xadrez teve já envolvidos mais de 50 atletas nos
							últimos 5 anos.
						</p>
						<p className="text-sm leading-relaxed text-text">
							Como acontece com todas as modalidades e atividades desportivas da
							ADCCA, além desta performance desportiva, todos atletas desta
							modalidade contam com um forte acompanhamento nas vertentes pessoal,
							social e humana.
						</p>
					</div>
				</div>
			</section>

			<section className="pb-12">
				<div className="container">
					<div className="mx-auto max-w-xl rounded-xl border border-border bg-bg-light p-8 text-center">
						<h3 className="font-heading text-xl font-semibold text-gray-800">
							Interessado no Xadrez?
						</h3>
						<p className="mt-2 text-sm text-text-light">
							Consulte os horários disponíveis e inscreva o seu filho(a).
						</p>
						<Link
							to="/horarios"
							className="mt-5 inline-block rounded-lg bg-secondary px-7 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-secondary-dark"
						>
							Ver horários de Xadrez
						</Link>
					</div>
				</div>
			</section>
		</div>
	);
}
