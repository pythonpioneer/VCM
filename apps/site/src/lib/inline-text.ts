export type InlineTextTokenKind = 'text' | 'strong' | 'code';

export interface InlineTextToken {
	kind: InlineTextTokenKind;
	value: string;
}

// Only two inline forms are supported so authored content stays plain text and
// cannot smuggle arbitrary HTML into statically generated pages.
const INLINE_MARKUP_PATTERN = /(\*\*[^*]+\*\*|`[^`]+`)/g;

/**
 * Splits authored text into plain, bold, and inline-code tokens. Unknown or
 * unbalanced markers remain literal text rather than disappearing.
 */
export function parseInlineText(text: string): readonly InlineTextToken[] {
	const tokens: InlineTextToken[] = [];
	for (const part of text.split(INLINE_MARKUP_PATTERN)) {
		if (part.length === 0) {
			continue;
		}
		if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
			tokens.push({ kind: 'strong', value: part.slice(2, -2) });
			continue;
		}
		if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
			tokens.push({ kind: 'code', value: part.slice(1, -1) });
			continue;
		}
		tokens.push({ kind: 'text', value: part });
	}
	return tokens;
}
