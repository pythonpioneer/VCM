import { describe, expect, it } from 'vitest';

import { toHeadingId } from '@/lib/content';
import { parseInlineText } from '@/lib/inline-text';
import { serializeJsonLd } from '@/lib/json-ld';
import { resolveThemePreference } from '@/lib/theme';

describe('toHeadingId', () => {
	it('produces stable URL-safe anchors', () => {
		expect(toHeadingId('Architecture overview')).toBe('architecture-overview');
		expect(toHeadingId('Security & access')).toBe('security-access');
		// Escaped accents keep the source ASCII while still testing diacritic normalization.
		expect(toHeadingId('  Caf\u00e9 / cr\u00e8me  ')).toBe('cafe-creme');
		expect(toHeadingId('!!!')).toBe('section');
	});
});

describe('parseInlineText', () => {
	it('splits bold and inline-code markup into tokens', () => {
		expect(parseInlineText('**Server authority.** Uses `Vehicle` rows.')).toEqual([
			{ kind: 'strong', value: 'Server authority.' },
			{ kind: 'text', value: ' Uses ' },
			{ kind: 'code', value: 'Vehicle' },
			{ kind: 'text', value: ' rows.' },
		]);
	});

	it('keeps unbalanced markup and HTML-looking text literal', () => {
		expect(parseInlineText('**not bold <script> alert(1)')).toEqual([
			{ kind: 'text', value: '**not bold <script> alert(1)' },
		]);
	});
});

describe('serializeJsonLd', () => {
	it('escapes script-terminating and line-separator characters', () => {
		const value = { name: '</script><script>alert(1)</script>', note: 'a & b\u2028c\u2029d' };
		const serialized = serializeJsonLd(value);

		expect(serialized).not.toContain('</script>');
		expect(serialized).not.toContain('<');
		expect(serialized).not.toContain('>');
		expect(serialized).not.toContain('\u2028');
		expect(serialized).not.toContain('\u2029');
		expect(JSON.parse(serialized)).toEqual(value);
	});

	it('rejects non-serializable values', () => {
		expect(() => serializeJsonLd(undefined)).toThrow(TypeError);
	});
});

describe('resolveThemePreference', () => {
	it('prefers a stored valid choice over the system preference', () => {
		expect(resolveThemePreference('dark', false)).toBe('dark');
		expect(resolveThemePreference('light', true)).toBe('light');
	});

	it('falls back to the system preference when nothing valid is stored', () => {
		expect(resolveThemePreference(null, true)).toBe('dark');
		expect(resolveThemePreference(null, false)).toBe('light');
		expect(resolveThemePreference('invalid', true)).toBe('dark');
	});
});
