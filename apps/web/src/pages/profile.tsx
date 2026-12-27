import { ProfileCard } from '@/features/profile/components/profile-card.tsx';

export function ProfilePage() {
	return (
		<section aria-labelledby="profile-heading" className="space-y-5">
			<div>
				<p className="text-xs font-semibold tracking-[0.2em] text-sky-700 uppercase dark:text-sky-300">
					Account
				</p>
				<h1
					id="profile-heading"
					className="mt-2 text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-4xl"
				>
					Profile
				</h1>
				<p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--text-subtle)]">
					Your employee details and operational assignment.
				</p>
			</div>
			<ProfileCard />
		</section>
	);
}
