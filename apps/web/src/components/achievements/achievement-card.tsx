import { Lock, Trophy } from "lucide-react";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import {
	type Achievement,
	formatDate,
	TIER_BORDER_COLORS,
	TIER_COLORS,
} from "./achievements-shared";

interface AchievementCardProps {
	achievement: Achievement;
	isEarned: boolean;
	earnedAt?: Date;
	progress?: number | null;
}

export const AchievementCard = ({
	achievement,
	isEarned,
	earnedAt,
	progress,
}: AchievementCardProps) => {
	const tierColor = TIER_COLORS[achievement.tier];
	const tierBorder = TIER_BORDER_COLORS[achievement.tier];
	const progressValue = progress ?? 0;

	return (
		<Card
			className={cn(
				"relative overflow-hidden transition-all",
				isEarned
					? `ring-2 ${tierBorder} bg-card`
					: "bg-card/50 opacity-60 grayscale"
			)}
		>
			<CardContent className="p-4">
				<div className="flex items-start gap-3">
					<div
						className={cn(
							"flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full ring-2",
							isEarned
								? `${tierColor} ${tierBorder}`
								: "bg-gray-300 ring-gray-300/50"
						)}
					>
						{isEarned ? (
							<Trophy className="h-6 w-6 text-white" />
						) : (
							<Lock className="h-6 w-6 text-gray-500" />
						)}
					</div>
					<div className="min-w-0 flex-1">
						<div className="flex items-center gap-2">
							<CardTitle className="text-sm">{achievement.name}</CardTitle>
							<span
								className={cn(
									"rounded px-1.5 py-0.5 font-bold text-[10px] text-white uppercase",
									tierColor
								)}
							>
								{achievement.tier}
							</span>
						</div>
						<p className="mt-1 text-muted-foreground text-xs">
							{achievement.description}
						</p>
						<div className="mt-2 flex items-center gap-2 text-xs">
							<span className="font-medium text-amber-500">
								+{achievement.points} pts
							</span>
						</div>
					</div>
				</div>

				{isEarned && earnedAt && (
					<p className="mt-3 text-muted-foreground text-xs">
						Earned {formatDate(earnedAt)}
					</p>
				)}

				{!isEarned && progressValue > 0 && (
					<div className="mt-3 space-y-1">
						<div className="flex justify-between text-xs">
							<span className="text-muted-foreground">Progress</span>
							<span className="font-medium">{progressValue}%</span>
						</div>
						<Progress className="h-1.5" value={progressValue} />
					</div>
				)}
			</CardContent>
		</Card>
	);
};
