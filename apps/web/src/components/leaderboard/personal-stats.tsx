"use client";

import { ArrowRightLeft, Star, Trophy, Zap } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface PersonalStatsProps {
	rank: {
		exchangeRank: number;
		totalExchanges: number;
		averageRating: number;
		totalRatings: number;
		activeListings: number;
		points: {
			balance: number;
			level: number;
			totalEarned: number;
		};
	};
	className?: string;
}

function LegoStudStrip({
	count = 3,
	className,
}: {
	count?: number;
	className?: string;
}) {
	return (
		<div className={cn("flex items-center gap-1.5", className)}>
			{Array.from({ length: count }).map((_, i) => (
				<div
					className="h-2 w-2 rounded-full bg-foreground/[0.06]"
					key={`stud-${i.toString()}`}
					style={{
						animation: "stud-pulse 3s ease-in-out infinite",
						animationDelay: `${i * 200}ms`,
					}}
				/>
			))}
		</div>
	);
}

export function PersonalStats({ rank, className }: PersonalStatsProps) {
	const stats = [
		{
			icon: Trophy,
			label: "Exchange Rank",
			value: `#${rank.exchangeRank}`,
			iconClass: "text-yellow-500",
		},
		{
			icon: ArrowRightLeft,
			label: "Total Exchanges",
			value: String(rank.totalExchanges),
			iconClass: "text-blue-500",
		},
		{
			icon: Star,
			label: "Avg Rating",
			value: rank.averageRating.toFixed(1),
			iconClass: "text-yellow-400",
		},
		{
			icon: Zap,
			label: "Points",
			value: String(rank.points.balance),
			iconClass: "text-purple-500",
		},
	];

	return (
		<Card
			className={cn(
				"relative overflow-hidden rounded-2xl border-2 border-primary/20 bg-gradient-to-br from-primary/5 to-primary/10 shadow-md",
				className
			)}
		>
			<LegoStudStrip className="absolute top-2 left-2 opacity-50" count={3} />
			<LegoStudStrip
				className="absolute right-2 bottom-2 opacity-50"
				count={3}
			/>

			<CardContent className="relative z-10 p-4">
				<div className="mb-3 flex items-center gap-2">
					<div className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-primary/30 bg-primary/10 text-primary">
						<Trophy className="h-3.5 w-3.5" />
					</div>
					<h3 className="font-extrabold text-sm">Your Stats</h3>
				</div>

				<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
					{stats.map((stat) => (
						<div
							className="flex flex-col items-center gap-1 rounded-xl border-2 border-border bg-card p-3 shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]"
							key={stat.label}
						>
							<stat.icon className={cn("h-4 w-4", stat.iconClass)} />
							<span className="font-black text-lg leading-none">
								{stat.value}
							</span>
							<span className="font-semibold text-[10px] text-muted-foreground uppercase tracking-wider">
								{stat.label}
							</span>
						</div>
					))}
				</div>

				{rank.activeListings > 0 && (
					<div className="mt-3 text-center">
						<span className="font-medium text-muted-foreground text-xs">
							{rank.activeListings} active listing
							{rank.activeListings === 1 ? "" : "s"} | Level {rank.points.level}
						</span>
					</div>
				)}
			</CardContent>
		</Card>
	);
}
