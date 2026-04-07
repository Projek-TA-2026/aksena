import { BookOpen, Flame, Star, Trophy } from "lucide-react";

import type { ReadingStats } from "./reading-list-content.shared";
import { StatCard } from "./reading-stat-card";

export function StatsSection({ stats }: { stats: ReadingStats | undefined }) {
	return (
		<div
			className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4"
			style={{ animation: "brick-stagger 0.5s ease-out 0.1s both" }}
		>
			<StatCard
				accentClass="text-secondary"
				icon={BookOpen}
				label="Total Books"
				value={stats?.totalBooks ?? 0}
			/>
			<StatCard
				accentClass="text-primary"
				icon={Flame}
				label="Reading Now"
				value={stats?.currentlyReading ?? 0}
			/>
			<StatCard
				accentClass="text-accent"
				icon={Trophy}
				label="Completed"
				value={stats?.completedBooks ?? 0}
			/>
			<StatCard
				accentClass="text-destructive"
				icon={Star}
				label="Reading Time"
				subtext="min"
				value={stats?.totalReadingTime ?? 0}
			/>
		</div>
	);
}
