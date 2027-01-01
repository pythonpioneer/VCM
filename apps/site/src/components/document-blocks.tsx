import Link from 'next/link';

import { ArchitectureDiagram } from '@/components/architecture-diagram';
import { AlertIcon, ArrowRightIcon, InfoIcon } from '@/components/icons';
import type { DocumentBlock, DocumentLinksBlock } from '@/content/document';
import { parseInlineText } from '@/lib/inline-text';

/** Renders the static portfolio of authored content blocks. */
export function DocumentBlocks({ blocks }: { blocks: readonly DocumentBlock[] }) {
	const occurrences = new Map<string, number>();
	return (
		<>
			{blocks.map((block) => {
				const signature = JSON.stringify(block) ?? block.kind;
				const occurrence = occurrences.get(signature) ?? 0;
				occurrences.set(signature, occurrence + 1);
				return (
					<DocumentBlockView
						key={`${block.kind}-${occurrence}-${signature}`}
						block={block}
					/>
				);
			})}
		</>
	);
}

function DocumentBlockView({ block }: { block: DocumentBlock }) {
	switch (block.kind) {
		case 'paragraphs':
			return (
				<div className="space-y-4 text-base leading-8 text-ink-light">
					{block.paragraphs.map((paragraph) => (
						<p key={paragraph}>
							<InlineText text={paragraph} />
						</p>
					))}
				</div>
			);
		case 'list':
			return block.ordered ? (
				<ol className="list-decimal space-y-2.5 pl-5 text-base leading-8 text-ink-light marker:font-semibold marker:text-muted">
					{block.items.map((item) => (
						<li key={item} className="pl-1">
							<InlineText text={item} />
						</li>
					))}
				</ol>
			) : (
				<ul className="list-disc space-y-2.5 pl-5 text-base leading-8 text-ink-light marker:text-brand-text">
					{block.items.map((item) => (
						<li key={item} className="pl-1">
							<InlineText text={item} />
						</li>
					))}
				</ul>
			);
		case 'steps':
			return (
				<ol className="space-y-4">
					{block.items.map((item, index) => (
						<li
							key={item.title}
							className="flex gap-4 rounded-2xl border border-line bg-surface p-5"
						>
							<span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-tint font-mono text-xs font-semibold text-brand-text">
								{index + 1}
							</span>
							<div>
								<p className="text-sm font-semibold text-ink">{item.title}</p>
								<p className="mt-1.5 text-sm leading-7 text-ink-light">
									<InlineText text={item.description} />
								</p>
							</div>
						</li>
					))}
				</ol>
			);
		case 'table':
			return (
				<figure className="overflow-hidden rounded-2xl border border-line bg-surface">
					{block.caption ? (
						<figcaption className="border-b border-line-soft bg-surface-soft px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-muted">
							{block.caption}
						</figcaption>
					) : null}
					<section
						className="overflow-x-auto"
						// biome-ignore lint/a11y/noNoninteractiveTabindex: horizontally scrollable table must be reachable by keyboard
						tabIndex={0}
						aria-label={block.caption ?? 'Data table'}
					>
						<table className="w-full min-w-[40rem] border-collapse text-left text-sm">
							<thead className="bg-surface-soft">
								<tr>
									{block.columns.map((column) => (
										<th
											key={column}
											scope="col"
											className="border-b border-line px-4 py-3 align-bottom font-semibold text-ink"
										>
											<InlineText text={column} />
										</th>
									))}
								</tr>
							</thead>
							<tbody>
								{block.rows.map((row) => (
									<tr
										key={row.join('|')}
										className="border-b border-line-soft last:border-b-0"
									>
										{row.map((cell, cellIndex) => (
											<td
												key={`${block.columns[cellIndex] ?? 'column'}-${cell}`}
												className="px-4 py-3 align-top leading-6 text-ink-light"
											>
												<InlineText text={cell} />
											</td>
										))}
									</tr>
								))}
							</tbody>
						</table>
					</section>
				</figure>
			);
		case 'callout': {
			const isWarning = block.tone === 'warning';
			const Icon = isWarning ? AlertIcon : InfoIcon;
			return (
				<aside
					role={isWarning ? 'note' : undefined}
					className={`rounded-2xl border p-5 sm:p-6 ${
						isWarning
							? 'border-warning-border bg-warning-bg text-warning-text'
							: 'border-line bg-surface-soft text-ink-light'
					}`}
				>
					<div className="flex items-start gap-3">
						<Icon
							className={`mt-0.5 h-5 w-5 shrink-0 ${isWarning ? 'text-warning-text' : 'text-brand-text'}`}
						/>
						<div>
							<p
								className={`text-sm font-semibold ${isWarning ? 'text-warning-text' : 'text-ink'}`}
							>
								{block.title}
							</p>
							<div className="mt-2 space-y-3 text-sm leading-7">
								{block.paragraphs.map((paragraph) => (
									<p key={paragraph}>
										<InlineText text={paragraph} />
									</p>
								))}
							</div>
						</div>
					</div>
				</aside>
			);
		}
		case 'code':
			return (
				<figure className="overflow-hidden rounded-2xl border border-line bg-surface-soft">
					<section
						className="overflow-x-auto"
						// biome-ignore lint/a11y/noNoninteractiveTabindex: horizontally scrollable code example must be reachable by keyboard
						tabIndex={0}
						aria-label={`${block.language} code example`}
					>
						<pre className="p-5 text-xs leading-6 text-ink-light">
							<code className={`language-${block.language}`}>{block.code}</code>
						</pre>
					</section>
					<figcaption className="border-t border-line bg-surface px-5 py-3 text-xs leading-5 text-muted">
						<span className="font-mono font-semibold">{block.language}</span>
						{block.caption ? ` - ${block.caption}` : null}
					</figcaption>
				</figure>
			);
		case 'diagram':
			return (
				<figure>
					<section
						className="overflow-x-auto rounded-2xl border border-line bg-surface p-4 sm:p-6"
						// biome-ignore lint/a11y/noNoninteractiveTabindex: horizontally scrollable diagram must be reachable by keyboard
						tabIndex={0}
						aria-label="Architecture diagram"
					>
						<ArchitectureDiagram diagram={block.diagram} />
					</section>
					<figcaption className="mt-3 px-1 text-xs leading-5 text-muted">
						{block.caption}
					</figcaption>
				</figure>
			);
		case 'links':
			return <LinksBlock block={block} />;
		default: {
			const exhaustive: never = block;
			throw new Error(`Unsupported document block: ${String(exhaustive)}`);
		}
	}
}

function LinksBlock({ block }: { block: DocumentLinksBlock }) {
	return (
		<div className="rounded-2xl border border-line bg-surface-soft p-6">
			{block.title ? (
				<p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
					{block.title}
				</p>
			) : null}
			<ul className={`grid gap-3 ${block.title ? 'mt-4' : ''}`}>
				{block.items.map((item) => {
					const isExternal = item.href.startsWith('http');
					const content = (
						<>
							<span className="flex-1">
								<span className="block text-sm font-semibold text-ink">
									{item.label}
								</span>
								{item.description ? (
									<span className="mt-1 block text-sm leading-6 text-ink-light">
										{item.description}
									</span>
								) : null}
							</span>
							<ArrowRightIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-text" />
						</>
					);
					const className =
						'flex items-start gap-3 rounded-xl border border-line bg-surface p-4 transition-colors hover:bg-tertiary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

					return (
						<li key={item.href}>
							{isExternal ? (
								<a
									href={item.href}
									target="_blank"
									rel="noopener noreferrer"
									className={className}
								>
									{content}
								</a>
							) : (
								<Link href={item.href} className={className}>
									{content}
								</Link>
							)}
						</li>
					);
				})}
			</ul>
		</div>
	);
}

function InlineText({ text }: { text: string }) {
	const tokens = parseInlineText(text);
	let offset = 0;
	return (
		<>
			{tokens.map((token) => {
				const key = `${token.kind}-${offset}-${token.value}`;
				offset += token.value.length;
				if (token.kind === 'strong') {
					return (
						<strong key={key} className="font-semibold text-ink">
							{token.value}
						</strong>
					);
				}
				if (token.kind === 'code') {
					return (
						<code
							key={key}
							className="rounded bg-surface-soft px-1.5 py-0.5 font-mono text-[0.9em] text-ink"
						>
							{token.value}
						</code>
					);
				}
				return <span key={key}>{token.value}</span>;
			})}
		</>
	);
}
