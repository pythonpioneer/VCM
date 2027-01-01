import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { ArchitecturePageView } from '@/components/architecture-page';
import { getArchitectureDetailPages, getArchitecturePage } from '@/content/architecture';
import { buildPageMetadata } from '@/lib/metadata';

interface ArchitectureDetailPageProps {
	params: Promise<{ slug: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
	return getArchitectureDetailPages().map((page) => ({ slug: page.slug }));
}

export async function generateMetadata({ params }: ArchitectureDetailPageProps): Promise<Metadata> {
	const { slug } = await params;
	const page = getArchitecturePage(slug);
	if (!page || page.slug === 'overview') {
		return { title: 'Architecture page not found' };
	}
	return buildPageMetadata({
		title: page.title,
		description: page.description,
		path: page.path,
	});
}

export default async function ArchitectureDetailPage({ params }: ArchitectureDetailPageProps) {
	const { slug } = await params;
	const page = getArchitecturePage(slug);
	if (!page || page.slug === 'overview') {
		notFound();
	}
	return <ArchitecturePageView page={page} />;
}
