import type { ReactNode } from 'react';

import { ExternalLinkIcon } from '@/components/icons';

interface ExternalLinkProps {
	href: string;
	className?: string;
	children: ReactNode;
	showIcon?: boolean;
}

/**
 * External links always open in a new tab with noopener/noreferrer so the
 * public site never hands window.opener to a separately deployed app.
 */
export function ExternalLink({ href, className, children, showIcon = true }: ExternalLinkProps) {
	return (
		<a href={href} target="_blank" rel="noopener noreferrer" className={className}>
			{children}
			{showIcon ? <ExternalLinkIcon className="h-4 w-4 shrink-0" /> : null}
		</a>
	);
}
