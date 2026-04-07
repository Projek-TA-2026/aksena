import { BookOpen, Flame, Heart, Users, Zap } from "lucide-react";

export type AchievementTier = "BRONZE" | "SILVER" | "GOLD" | "PLATINUM";
export type AchievementCategory =
	| "READING"
	| "COLLECTION"
	| "COMMUNITY"
	| "EXCHANGE"
	| "GAMIFICATION";

export const TIER_COLORS: Record<AchievementTier, string> = {
	BRONZE: "bg-amber-600",
	SILVER: "bg-slate-400",
	GOLD: "bg-yellow-500",
	PLATINUM: "bg-cyan-400",
};

export const TIER_BORDER_COLORS: Record<AchievementTier, string> = {
	BRONZE: "ring-amber-600/50",
	SILVER: "ring-slate-400/50",
	GOLD: "ring-yellow-500/50",
	PLATINUM: "ring-cyan-400/50",
};

export const CATEGORY_CONFIG: Record<
	AchievementCategory,
	{ label: string; icon: typeof BookOpen }
> = {
	READING: { label: "Reading", icon: BookOpen },
	COLLECTION: { label: "Collection", icon: Heart },
	COMMUNITY: { label: "Community", icon: Users },
	EXCHANGE: { label: "Exchange", icon: Zap },
	GAMIFICATION: { label: "Gamification", icon: Flame },
};

export const CATEGORY_ORDER: AchievementCategory[] = [
	"READING",
	"COLLECTION",
	"COMMUNITY",
	"EXCHANGE",
	"GAMIFICATION",
];

export interface Achievement {
	id: string;
	name: string;
	description: string;
	category: AchievementCategory;
	tier: AchievementTier;
	points: number;
	criteria: unknown;
}

export interface UserAchievement {
	id: string;
	achievement: Achievement;
	earnedAt: Date;
	progress: number | null;
}

export const formatDate = (date: Date): string => {
	return new Date(date).toLocaleDateString("en-US", {
		month: "short",
		day: "numeric",
		year: "numeric",
	});
};
