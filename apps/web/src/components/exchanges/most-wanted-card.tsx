"use client";

import { BookOpen, Crown, Flame, Sparkles, TrendingUp } from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/utils";

interface MostWantedCardProps {
	title: string;
	author: string;
	requests: number;
	image?: string | null;
	badge?: "High Demand" | "Trending" | "Popular";
	rank?: number;
	className?: string;
}

const BADGE_CONFIG = {
	"High Demand": {
		className: "border-destructive/40 bg-destructive/15 text-destructive",
		icon: Flame,
	},
	Trending: {
		className: "border-orange-500/40 bg-orange-500/15 text-orange-500",
		icon: TrendingUp,
	},
	Popular: {
		className: "border-primary/40 bg-primary/15 text-primary",
		icon: Sparkles,
	},
};

const RANK_STYLES: Record<number, string> = {
	1: "border-amber-500/50 bg-gradient-to-br from-amber-500/10 to-amber-600/5",
	2: "border-slate-400/50 bg-gradient-to-br from-slate-400/10 to-slate-500/5",
	3: "border-amber-700/50 bg-gradient-to-br from-amber-700/10 to-amber-800/5",
};

export function MostWantedCard({
	title,
	author,
	requests,
	image,
	badge,
	rank,
	className,
}: MostWantedCardProps) {
	const badgeConfig = badge ? BADGE_CONFIG[badge] : null;
	const BadgeIcon = badgeConfig?.icon ?? Sparkles;
	const rankStyle = rank && rank <= 3 ? RANK_STYLES[rank] : "";

	return (
		<div
			className={cn(
				"group relative flex h-44 w-[280px] shrink-0 overflow-hidden rounded-xl border-2 border-border bg-card shadow-[4px_4px_0px_0px_rgba(0,0,0,0.1)] transition-all duration-200 hover:-translate-y-1 hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,0.15)]",
				rankStyle,
				className
			)}
		>
			{rank && rank <= 3 && (
				<div className="absolute top-2 left-2 z-10 flex h-7 w-7 items-center justify-center rounded-lg border-2 border-amber-500/50 bg-amber-500/20 font-black text-amber-600 text-sm shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]">
					{rank === 1 ? <Crown className="h-4 w-4 fill-amber-500" /> : rank}
				</div>
			)}

			<div className="relative h-full w-[115px] shrink-0 overflow-hidden">
				{image ? (
					<Image
						alt={title}
						className="object-cover transition-transform duration-300 group-hover:scale-105"
						fill
						sizes="120px"
						src={image}
					/>
				) : (
					<div className="flex h-full w-full items-center justify-center bg-muted">
						<BookOpen className="h-8 w-8 text-muted-foreground" />
					</div>
				)}
				<div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-card/80 to-transparent" />
			</div>

			<div className="flex flex-1 flex-col justify-between p-4">
				<div className="space-y-1.5">
					<h3 className="line-clamp-2 font-extrabold text-base leading-tight group-hover:text-primary">
						{title}
					</h3>
					<p className="line-clamp-1 font-medium text-muted-foreground text-sm">
						{author}
					</p>
				</div>

				<div className="flex flex-col gap-2">
					{badgeConfig && (
						<span
							className={cn(
								"inline-flex w-fit items-center gap-1.5 rounded-lg border-2 px-2.5 py-1 font-bold text-[10px] uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]",
								badgeConfig.className
							)}
						>
							<BadgeIcon className="h-3 w-3" />
							{badge}
						</span>
					)}
					<div className="flex items-center gap-1.5 rounded-lg border-2 border-border bg-muted/50 px-2.5 py-1.5">
						<span className="font-black text-foreground text-sm">
							{requests}
						</span>
						<span className="font-medium text-muted-foreground text-xs">
							requests
						</span>
					</div>
				</div>
			</div>
		</div>
	);
}
