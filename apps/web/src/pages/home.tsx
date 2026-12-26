import { ThemeToggle } from '@/components/theme-toggle.tsx';

export function HomePage() {
	return (
		<main className="relative flex min-h-dvh flex-col items-center justify-center gap-2 bg-[var(--bg)] p-6 text-[var(--text)]">
			<div className="absolute top-4 right-4 sm:top-6 sm:right-6">
				<ThemeToggle />
			</div>
			<h1 className="text-5xl font-bold tracking-widest">VCM</h1>
			<p className="text-lg font-medium text-[var(--text-muted)]">
				Vehicle Custody Management
			</p>
			<p className="text-sm text-[var(--text-subtle)]">Web app foundation is ready.</p>
		</main>
	);
}
