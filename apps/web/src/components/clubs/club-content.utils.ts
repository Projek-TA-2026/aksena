export function formatRelativeDate(date: Date | string): string {
	const now = new Date();
	const parsedDate = new Date(date);
	const diffMs = now.getTime() - parsedDate.getTime();
	const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

	if (diffDays === 0) {
		return "Hari ini";
	}

	if (diffDays === 1) {
		return "Kemarin";
	}

	if (diffDays < 7) {
		return `${diffDays} hari yang lalu`;
	}

	if (diffDays < 30) {
		return `${Math.floor(diffDays / 7)} minggu yang lalu`;
	}

	if (diffDays < 365) {
		return `${Math.floor(diffDays / 30)} bulan yang lalu`;
	}

	return `${Math.floor(diffDays / 365)} tahun yang lalu`;
}
