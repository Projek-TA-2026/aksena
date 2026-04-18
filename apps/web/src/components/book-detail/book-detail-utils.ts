export function formatRatingCount(count: number): string {
	if (count >= 1_000_000) {
		return `${(count / 1_000_000).toFixed(1)}M`;
	}
	if (count >= 1000) {
		return `${(count / 1000).toFixed(count >= 10_000 ? 0 : 1)}K`;
	}
	return count.toString();
}

export function formatRelativeDate(date: Date | string): string {
	const now = new Date();
	const d = new Date(date);
	const diffMs = now.getTime() - d.getTime();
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

export function computeRatingDistribution(
	ratings: Array<{ rating: number }>
): Array<{ stars: number; count: number; percent: number }> {
	const distribution = [5, 4, 3, 2, 1].map((stars) => ({
		stars,
		count: 0,
		percent: 0,
	}));

	const total = ratings.length;
	if (total === 0) {
		return distribution;
	}

	for (const r of ratings) {
		const idx = 5 - Math.round(r.rating);
		if (idx >= 0 && idx < 5) {
			distribution[idx].count++;
		}
	}

	for (const item of distribution) {
		item.percent = Math.round((item.count / total) * 100);
	}

	return distribution;
}
