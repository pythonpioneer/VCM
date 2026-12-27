import { EMPLOYEE_ROLE_LABELS, type EmployeeRole } from '@vcm/shared/contracts';

const roleTone: Record<EmployeeRole, string> = {
	ADMIN: 'border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-200',
	OPERATIONS_MANAGER:
		'border-violet-500/25 bg-violet-500/10 text-violet-700 dark:text-violet-200',
	WAREHOUSE_EMPLOYEE: 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-200',
	RUNNER: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200',
	WORKSHOP_EMPLOYEE: 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-200',
	SHOWROOM_EMPLOYEE:
		'border-fuchsia-500/25 bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-200',
	VIEWER: 'border-slate-500/25 bg-slate-500/10 text-slate-700 dark:text-slate-300',
};

export function RoleBadge({ role }: { role: EmployeeRole }) {
	return (
		<span
			className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${roleTone[role]}`}
		>
			{EMPLOYEE_ROLE_LABELS[role]}
		</span>
	);
}
