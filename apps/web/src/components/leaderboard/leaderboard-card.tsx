"use client";

import type { ReactNode } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { getInitials, getUserAvatarUrl } from "@/lib/image";
import { cn } from "@/lib/utils";

interface LeaderboardCardProps {
	rank: number;
	user?: {
		id: string;
		name: string;
		image: string | null;
		location?: string | null;
	} | null;
	subtitle: string;
	children?: ReactNode;
	className?: string;
}

function getRankStyle(rank: number) {
	switch (rank) {
		case 1:
			return "border-yellow-500/30 bg-yellow-500/5";
		case 2:
			return "border-gray-400/30 bg-gray-100/5";
		case 3:
			return "border-amber-600/30 bg-amber-600/5";
		default:
			return "border-border bg-card";
	}
}

function getRankBadgeStyle(rank: number) {
	switch (rank) {
		case 1:
			return "bg-yellow-500 text-yellow-950 border-yellow-600/30";
		case 2:
			return "bg-gray-300 text-gray-700 border-gray-400/30";
		case 3:
			return "bg-amber-600 text-amber-100 border-amber-700/30";
		default:
			return "bg-muted text-muted-foreground border-border";
	}
}

export function LeaderboardCard({
	rank,
	user,
	subtitle,
	children,
	className,
}: LeaderboardCardProps) {
	return (
		<div
			className={cn(
				"flex items-center gap-4 rounded-xl border-2 p-4 shadow-[3px_3px_0px_0px_rgba(0,0,0,0.15)] transition-all hover:-translate-y-0.5 hover:shadow-[1px_1px_0px_0px_rgba(0,0,0,0.15)]",
				getRankStyle(rank),
				className
			)}
		>
			<div
				className={cn(
					"flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 font-black text-lg",
					getRankBadgeStyle(rank)
				)}
			>
				{rank}
			</div>

			<Avatar size="lg">
				<AvatarImage
					alt={user?.name ?? ""}
					src={getUserAvatarUrl(user?.image)}
				/>
				<AvatarFallback>{getInitials(user?.name)}</AvatarFallback>
			</Avatar>

			<div className="min-w-0 flex-1">
				<p className="truncate font-bold text-sm">{user?.name ?? "Unknown"}</p>
				<p className="truncate text-muted-foreground text-xs">{subtitle}</p>
			</div>

			{children && <div className="shrink-0">{children}</div>}
		</div>
	);
}
