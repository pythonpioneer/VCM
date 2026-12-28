import { formatHandoverCountdown } from '@vcm/shared/contracts';
import { useEffect, useState } from 'react';

export const custodyInputClass =
	'min-h-11 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] shadow-sm outline-none transition focus:border-sky-500/50 focus:ring-4 focus:ring-sky-500/10 disabled:cursor-not-allowed disabled:opacity-60 dark:focus:border-sky-400/60';

export const custodySelectClass = `${custodyInputClass} appearance-none pr-10`;

export const custodySelectStyle = {
	backgroundImage:
		"url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3E%3Cpath stroke='%2394a3b8' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.8' d='m6 8 4 4 4-4'/%3E%3C/svg%3E\")",
	backgroundPosition: 'right 0.75rem center',
	backgroundRepeat: 'no-repeat',
	backgroundSize: '1.25rem 1.25rem',
} as const;

export const custodyLabelClass = 'block text-sm font-medium text-[var(--text-muted)]';

export const custodyPrimaryButtonClass =
	'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-text)] shadow-lg shadow-sky-500/15 transition hover:bg-[var(--accent-hover)] focus:outline-none focus:ring-4 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:opacity-60';

export const custodySecondaryButtonClass =
	'inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-solid)] px-4 text-sm font-semibold text-[var(--text-muted)] transition hover:text-[var(--text)] focus:outline-none focus:ring-4 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:opacity-60';

export function formatDateTime(value: string): string {
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) {
		return value;
	}
	return date.toLocaleString(undefined, {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		hour: 'numeric',
		minute: '2-digit',
	});
}

export function CustodyPageHeader({ title, description }: { title: string; description: string }) {
	return (
		<div>
			<p className="text-xs font-semibold tracking-[0.2em] text-sky-700 uppercase dark:text-sky-300">
				Custody
			</p>
			<h1 className="mt-2 text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-4xl">
				{title}
			</h1>
			<p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--text-subtle)]">
				{description}
			</p>
		</div>
	);
}

/** Live remaining-time label for timed runner handovers. */
export function ExpiryCountdown({ expiresAt }: { expiresAt: string }) {
	const [nowMs, setNowMs] = useState(() => Date.now());

	useEffect(() => {
		const timer = setInterval(() => setNowMs(Date.now()), 1000);
		return () => clearInterval(timer);
	}, []);

	const text = formatHandoverCountdown(expiresAt, nowMs);
	return (
		<span className="font-semibold text-[var(--text)]" title={formatDateTime(expiresAt)}>
			{text}
		</span>
	);
}

export function CustodySectionCard({
	title,
	description,
	children,
}: {
	title: string;
	description?: string;
	children: React.ReactNode;
}) {
	return (
		<section className="rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-5 shadow-sm sm:p-6">
			<h2 className="text-base font-semibold text-[var(--text)]">{title}</h2>
			{description ? (
				<p className="mt-1 text-sm leading-6 text-[var(--text-subtle)]">{description}</p>
			) : null}
			<div className="mt-4">{children}</div>
		</section>
	);
}
