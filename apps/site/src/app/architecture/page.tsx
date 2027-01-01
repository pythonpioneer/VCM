import type { Metadata } from 'next';

import { ArchitecturePageView } from '@/components/architecture-page';
import { getArchitectureOverview } from '@/content/architecture';
import { buildPageMetadata } from '@/lib/metadata';

const overview = getArchitectureOverview();

export const metadata: Metadata = buildPageMetadata({
	title: overview.title,
	description: overview.description,
	path: overview.path,
});

export default function ArchitectureOverviewPage() {
	return <ArchitecturePageView page={overview} />;
}
