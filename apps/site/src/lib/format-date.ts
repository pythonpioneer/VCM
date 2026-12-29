const dateFormatter = new Intl.DateTimeFormat('en-US', {
	dateStyle: 'long',
	timeZone: 'UTC',
});

export function formatDate(value: string): string {
	return dateFormatter.format(new Date(value));
}
