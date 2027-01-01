const JSON_LD_ESCAPES: Record<string, string> = {
	'<': '\\u003c',
	'>': '\\u003e',
	'&': '\\u0026',
	'\u2028': '\\u2028',
	'\u2029': '\\u2029',
};

/**
 * Serializes JSON-LD for a script element. Escaping HTML-sensitive characters
 * keeps content containing `</script>` from terminating the element early.
 */
export function serializeJsonLd(value: unknown): string {
	const json = JSON.stringify(value);
	if (json === undefined) {
		throw new TypeError('JSON-LD value must be JSON-serializable.');
	}
	return json.replace(
		/[<>&\u2028\u2029]/g,
		(character) => JSON_LD_ESCAPES[character] ?? character,
	);
}
