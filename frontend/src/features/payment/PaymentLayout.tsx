import type { CSSProperties, ReactNode } from "react";
import type { Payment } from "@/api/paymentPage";
import { Crest } from "@/components/ui";
import { ScarfStrip } from "@/components/ui/Scarf";
import { t } from "@/i18n";
import { formatDayMonth, formatMonth, todayIso } from "@/utils/dateUtils";
import { money } from "@/utils/money";

interface PaymentLayoutProps {
	/** What is being paid; left out while it loads or when the link opens nothing. */
	readonly payment?: Payment;
	readonly children: ReactNode;
}

/**
 * The frame of the payment page: what is being paid in navy, always in sight, and what to do about
 * it beside it (below it up to 1023 px). No site menu, so nothing distracts.
 */
export function PaymentLayout({ payment, children }: PaymentLayoutProps) {
	return (
		<div className="public-site flex min-h-screen flex-col bg-surface text-on-surface lg:flex-row">
			<div className="px-4 py-3 md:px-8 lg:hidden">
				<Crest className="h-10 w-auto" size={40} />
			</div>
			{payment && (
				<>
					<aside
						aria-label={t("payment.summary")}
						className="bg-navy px-4 py-5 text-white md:px-8 lg:w-[41%] lg:max-w-[32.5rem] lg:p-14"
					>
						<PaymentSummary payment={payment} />
					</aside>
					<ScarfStrip className="lg:hidden" />
					<ScarfStrip direction="vertical" className="hidden lg:block" />
				</>
			)}
			<div className="flex flex-1 flex-col gap-16 px-4 py-7 md:px-8 lg:px-18 lg:py-10">
				<Crest className="hidden h-12 w-auto self-start lg:block" size={48} />
				<main className="flex w-full max-w-[27.5rem] flex-col gap-5">{children}</main>
			</div>
		</div>
	);
}

function PaymentSummary({ payment }: Readonly<{ payment: Payment }>) {
	const amount = money(payment.amount);
	return (
		<div className="[container-type:inline-size] lg:max-w-[23.75rem]">
			<p className="font-semibold">{subjectOf(payment)}</p>
			<p
				// As large as fits on one line: a longer amount gets smaller letters, it never breaks.
				style={{ "--fit": `${200 / amount.length}cqw` } as CSSProperties}
				className="font-display mt-1 text-[length:min(4rem,var(--fit))] font-extrabold leading-[0.95] whitespace-nowrap lg:mt-2.5 lg:text-[length:min(7.5rem,var(--fit))]"
			>
				{amount}
			</p>
			{payment.state === "OPEN" && payment.dueDate && (
				<p className="mt-2 text-white/85 lg:mt-4">
					{t(payment.dueDate < todayIso() ? "payment.dueBefore" : "payment.dueUntil", {
						date: formatDayMonth(payment.dueDate),
					})}
				</p>
			)}
			{payment.lines.length > 0 && (
				<ul className="mt-3 border-t border-white/25 pt-2 text-[0.9375rem] lg:mt-7 lg:pt-4">
					{payment.lines.map((line) => (
						<li
							key={`${line.name}-${line.size}`}
							className="flex justify-between gap-4 py-1 lg:py-2"
						>
							<span className="min-w-0 break-words">
								{line.quantity} × {line.name}
								{line.size && `, ${line.size}`}
							</span>
							<span className="shrink-0">{money(line.price * line.quantity)}</span>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}

function subjectOf(payment: Payment): string {
	switch (payment.kind) {
		case "INVOICE":
			return t("payment.subject.invoice", { month: formatMonth(payment.subject, "long") });
		case "FERIAS":
			return payment.subject;
		case "SHOP":
			return t("payment.subject.shop", { number: payment.subject });
	}
}
