export type DiagramId = 'system-map' | 'handover-lifecycle';

export interface DocumentParagraphsBlock {
	kind: 'paragraphs';
	paragraphs: readonly string[];
}

export interface DocumentListBlock {
	kind: 'list';
	ordered?: boolean;
	items: readonly string[];
}

export interface DocumentStepsBlock {
	kind: 'steps';
	items: readonly {
		title: string;
		description: string;
	}[];
}

export interface DocumentTableBlock {
	kind: 'table';
	columns: readonly string[];
	rows: readonly (readonly string[])[];
	caption?: string;
}

export interface DocumentCalloutBlock {
	kind: 'callout';
	tone: 'note' | 'warning';
	title: string;
	paragraphs: readonly string[];
}

export interface DocumentCodeBlock {
	kind: 'code';
	language: string;
	code: string;
	caption?: string;
}

export interface DocumentDiagramBlock {
	kind: 'diagram';
	diagram: DiagramId;
	caption: string;
}

export interface DocumentLinksBlock {
	kind: 'links';
	title?: string;
	items: readonly {
		href: string;
		label: string;
		description?: string;
	}[];
}

export type DocumentBlock =
	| DocumentParagraphsBlock
	| DocumentListBlock
	| DocumentStepsBlock
	| DocumentTableBlock
	| DocumentCalloutBlock
	| DocumentCodeBlock
	| DocumentDiagramBlock
	| DocumentLinksBlock;

export interface DocumentSection {
	heading: string;
	blocks: readonly DocumentBlock[];
}
