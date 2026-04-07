import { AchievementCard } from "./achievement-card";
import {
	type Achievement,
	type AchievementCategory,
	CATEGORY_CONFIG,
	type UserAchievement,
} from "./achievements-shared";

interface CategorySectionProps {
	category: AchievementCategory;
	achievements: Achievement[];
	earnedMap: Map<string, UserAchievement>;
}

export const CategorySection = ({
	category,
	achievements,
	earnedMap,
}: CategorySectionProps) => {
	const config = CATEGORY_CONFIG[category];
	const Icon = config.icon;

	if (achievements.length === 0) {
		return null;
	}

	return (
		<div className="space-y-4">
			<div className="flex items-center gap-2">
				<div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
					<Icon className="h-4 w-4 text-primary" />
				</div>
				<h2 className="font-semibold text-lg">{config.label}</h2>
				<span className="text-muted-foreground text-sm">
					(
					{
						achievements.filter((achievement) => earnedMap.has(achievement.id))
							.length
					}
					/{achievements.length})
				</span>
			</div>
			<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
				{achievements.map((achievement) => {
					const earned = earnedMap.get(achievement.id);

					return (
						<AchievementCard
							achievement={achievement}
							earnedAt={earned?.earnedAt}
							isEarned={!!earned}
							key={achievement.id}
							progress={earned?.progress}
						/>
					);
				})}
			</div>
		</div>
	);
};
