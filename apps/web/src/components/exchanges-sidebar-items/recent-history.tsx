"use client";

import { useAtom } from "jotai";
import { CheckCircle2, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { rightSidebarCollapsedAtom } from "@/store/sidebar-store";

interface ExchangeHistoryItem {
	id: string;
	bookTitle: string;
	fromUserId: string;
	toUserId: string;
	exchangeType: string;
	pointsAmount: number | null;
	completedAt: Date;
}

interface RecentHistoryProps {
	history: {
		asGiver: ExchangeHistoryItem[];
		asReceiver: ExchangeHistoryItem[];
	};
	currentUserId: string;
}

function formatTimeAgo(date: Date): string {
	const now = new Date();
	const diffMs = now.getTime() - new Date(date).getTime();
	const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

	if (diffDays === 0) {
		return "Today";
	}
	if (diffDays === 1) {
		return "Yesterday";
	}
	if (diffDays < 7) {
		return `${diffDays} days ago`;
	}
	if (diffDays < 30) {
		return `${Math.floor(diffDays / 7)} weeks ago`;
	}
	return `${Math.floor(diffDays / 30)} months ago`;
}

export function RecentHistory({ history, currentUserId }: RecentHistoryProps) {
	const [isCollapsed] = useAtom(rightSidebarCollapsedAtom);

	const allHistory = [...history.asGiver, ...history.asReceiver]
		.sort(
			(a, b) =>
				new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
		)
		.slice(0, 5);

	if (allHistory.length === 0) {
		return null;
	}

	return (
		<section className="w-full">
			<h3
				className={cn(
					"mb-4 flex items-center gap-2 font-extrabold transition-all",
					isCollapsed && "hidden"
				)}
			>
				<Star className="h-4 w-4 text-secondary" />
				Recent History
			</h3>

			<div
				className={cn(
					"space-y-3",
					isCollapsed && "flex flex-col items-center space-y-4"
				)}
			>
				{allHistory.map((item) => {
					const isGiver = item.fromUserId === currentUserId;
					const action = isGiver ? "Exchanged" : "Received";
					const points = item.pointsAmount ?? 0;

					return (
						<div
							className={cn(
								"group flex items-center justify-between rounded-xl border-2 border-border bg-card p-3 shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)] transition-all hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,0.15)]",
								isCollapsed &&
									"h-10 w-10 justify-center rounded-xl border-none bg-transparent p-0 shadow-none hover:bg-accent"
							)}
							key={item.id}
						>
							{isCollapsed ? (
								<div className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-green-500/30 bg-green-500/10">
									<CheckCircle2 className="h-4 w-4 text-green-500" />
								</div>
							) : (
								<>
									<div className="flex items-center gap-3">
										<div className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-green-500/30 bg-green-500/10 shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]">
											<CheckCircle2 className="h-4 w-4 text-green-500" />
										</div>
										<div>
											<p className="font-bold text-sm">
												{action} "{item.bookTitle}"
											</p>
											<p className="font-medium text-[10px] text-muted-foreground">
												{formatTimeAgo(item.completedAt)}
											</p>
										</div>
									</div>
									{points > 0 && (
										<span className="rounded-lg border-2 border-green-500/30 bg-green-500/10 px-2 py-0.5 font-bold text-green-500 text-xs shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]">
											+{points}pts
										</span>
									)}
								</>
							)}
						</div>
					);
				})}
			</div>
		</section>
	);
}
