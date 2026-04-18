"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import {
	Award,
	Calendar,
	Coins,
	Gift,
	History,
	Palette,
	Pin,
	ShoppingCart,
	Sparkles,
	Star,
	Tag,
	Zap,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { invalidateOptimisticQuery } from "@/components/brainrot/optimistic-infinite-cache";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { orpc } from "@/utils/orpc";

const ITEM_TYPE_CONFIG: Record<
	string,
	{
		label: string;
		icon: React.ReactNode;
		className: string;
	}
> = {
	BADGE: {
		label: "Badge",
		icon: <Award className="h-4 w-4" />,
		className: "border-amber-500/40 bg-amber-500/15 text-amber-500",
	},
	EXCHANGE_DISCOUNT: {
		label: "Discount",
		icon: <Tag className="h-4 w-4" />,
		className: "border-green-500/40 bg-green-500/15 text-green-500",
	},
	PROFILE_CUSTOMIZATION: {
		label: "Theme",
		icon: <Palette className="h-4 w-4" />,
		className: "border-purple-500/40 bg-purple-500/15 text-purple-500",
	},
	SPECIAL_FEATURE: {
		label: "Feature",
		icon: <Pin className="h-4 w-4" />,
		className: "border-blue-500/40 bg-blue-500/15 text-blue-500",
	},
};

const STATUS_CONFIG: Record<
	string,
	{
		label: string;
		className: string;
	}
> = {
	PENDING: {
		label: "Pending",
		className: "border-amber-500/40 bg-amber-500/15 text-amber-500",
	},
	COMPLETED: {
		label: "Completed",
		className: "border-green-500/40 bg-green-500/15 text-green-500",
	},
	REFUNDED: {
		label: "Refunded",
		className: "border-red-500/40 bg-red-500/15 text-red-500",
	},
};

function formatRelativeDate(date: Date | string): string {
	const now = new Date();
	const d = new Date(date);
	const diffMs = now.getTime() - d.getTime();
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

export function RedeemPageClient() {
	const [activeTab, setActiveTab] = useState<"catalog" | "history">("catalog");
	const [historyPage, setHistoryPage] = useState(1);

	const { data: catalogData, isLoading: catalogLoading } = useQuery(
		orpc.redemption.listRedeemableItems.queryOptions()
	);

	const { data: statsData } = useQuery(
		orpc.analytics.exchangeStats.queryOptions()
	);

	const { data: historyData, isLoading: historyLoading } = useQuery(
		orpc.redemption.getRedemptionHistory.queryOptions({
			input: { page: historyPage, limit: 10 },
		})
	);

	const redeemMutation = useMutation(
		orpc.redemption.redeemItem.mutationOptions({
			onSuccess: () => {
				toast.success("Item redeemed successfully!");
				invalidateOptimisticQuery(["redemption"]);
				invalidateOptimisticQuery(["analytics"]);
			},
			onError: (error) => {
				toast.error(
					error instanceof Error ? error.message : "Failed to redeem item"
				);
			},
		})
	);

	const currentBalance = statsData?.points?.balance ?? 0;

	return (
		<div className="min-h-screen bg-background text-foreground">
			<header className="sticky top-0 z-50 flex h-16 items-center border-border border-b-2 bg-card px-4 md:px-8">
				<div className="flex items-center gap-3">
					<div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-primary bg-primary/20 text-primary">
						<ShoppingCart className="h-5 w-5" />
					</div>
					<div>
						<h1 className="font-black text-lg leading-tight tracking-tight">
							Redeem Points
						</h1>
						<p className="font-medium text-muted-foreground text-xs">
							Spend your earned points
						</p>
					</div>
				</div>
				<div className="ml-auto flex items-center gap-2 rounded-lg border-2 border-border bg-card px-4 py-2 shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]">
					<Coins className="h-4 w-4 text-primary" />
					<span className="font-black text-lg text-primary">
						{currentBalance}
					</span>
					<span className="font-semibold text-muted-foreground text-xs">
						pts
					</span>
				</div>
			</header>

			<main className="container mx-auto max-w-5xl px-4 py-8 md:px-6">
				<div
					className="relative overflow-hidden rounded-2xl border-2 border-border bg-card p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.1)]"
					style={{ animation: "lego-pop 0.5s ease-out both" }}
				>
					<div className="flex items-center gap-4">
						<div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-primary bg-primary/20 text-primary">
							<Zap className="h-6 w-6" />
						</div>
						<div className="flex-1">
							<h2 className="font-black text-xl tracking-tight">
								Your Point Balance
							</h2>
							<p className="font-medium text-muted-foreground text-sm">
								Earn points from exchanges, reviews, and achievements
							</p>
						</div>
						<div className="text-right">
							<p className="font-black text-3xl text-primary">
								{currentBalance}
							</p>
							<p className="font-semibold text-muted-foreground text-xs">
								available points
							</p>
						</div>
					</div>
				</div>

				<div
					className="mt-6 flex gap-2"
					style={{ animation: "brick-stagger 0.5s ease-out 0.1s both" }}
				>
					<Button
						className={cn(
							"rounded-lg border-2 border-border font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]",
							activeTab === "catalog"
								? "bg-primary text-primary-foreground"
								: "bg-card"
						)}
						onClick={() => setActiveTab("catalog")}
						variant={activeTab === "catalog" ? "default" : "outline"}
					>
						<Star className="mr-2 h-4 w-4" />
						Catalog
					</Button>
					<Button
						className={cn(
							"rounded-lg border-2 border-border font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]",
							activeTab === "history"
								? "bg-primary text-primary-foreground"
								: "bg-card"
						)}
						onClick={() => setActiveTab("history")}
						variant={activeTab === "history" ? "default" : "outline"}
					>
						<History className="mr-2 h-4 w-4" />
						History
					</Button>
				</div>

				<Separator className="my-6 border-border" />

				{activeTab === "catalog" && (
					<div
						className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
						style={{ animation: "brick-stagger 0.5s ease-out 0.15s both" }}
					>
						{catalogLoading
							? Array.from({ length: 5 }).map((_, i) => (
									<div
										className="h-52 animate-pulse rounded-xl border-2 border-border bg-card shadow-[3px_3px_0px_0px_rgba(0,0,0,0.1)]"
										key={`skeleton-${i.toString()}`}
									/>
								))
							: catalogData?.catalog.map((item) => {
									const typeConfig =
										ITEM_TYPE_CONFIG[item.itemType] ?? ITEM_TYPE_CONFIG.BADGE;
									const canAfford = currentBalance >= item.pointsCost;
									const isRedeeming =
										redeemMutation.isPending &&
										redeemMutation.variables?.itemId === item.id;

									return (
										<div
											className="group rounded-xl border-2 border-border bg-card p-5 shadow-[3px_3px_0px_0px_rgba(0,0,0,0.1)] transition-all hover:translate-y-[-2px] hover:shadow-[4px_4px_0px_0px_rgba(0,0,0,0.1)]"
											key={item.id}
											style={{
												animation: `brick-stagger 0.5s ease-out ${(catalogData.catalog.indexOf(item) * 0.05).toFixed(2)}s both`,
											}}
										>
											<div className="flex items-start justify-between gap-3">
												<div
													className={cn(
														"flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2",
														typeConfig.className
													)}
												>
													{typeConfig.icon}
												</div>
												<Badge
													className={cn(
														"flex items-center gap-1 rounded-lg border-2 px-2.5 py-1 font-bold text-xs",
														typeConfig.className
													)}
													variant="outline"
												>
													{typeConfig.label}
												</Badge>
											</div>

											<div className="mt-4 space-y-1">
												<h3 className="font-extrabold text-base leading-tight">
													{item.name}
												</h3>
												<p className="font-medium text-muted-foreground text-sm">
													{item.description}
												</p>
											</div>

											<div className="mt-4 flex items-center justify-between">
												<div className="flex items-center gap-1.5">
													<Coins className="h-4 w-4 text-primary" />
													<span className="font-black text-lg text-primary">
														{item.pointsCost}
													</span>
													<span className="font-semibold text-muted-foreground text-xs">
														pts
													</span>
												</div>
												<Button
													className={cn(
														"rounded-lg border-2 border-border font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]",
														canAfford
															? "bg-primary text-primary-foreground"
															: "cursor-not-allowed opacity-50"
													)}
													disabled={!canAfford || isRedeeming}
													onClick={() => {
														redeemMutation.mutate({
															itemType: item.itemType,
															itemId: item.id,
														});
													}}
													size="sm"
												>
													{isRedeeming ? (
														<Sparkles className="mr-1.5 h-3.5 w-3.5 animate-spin" />
													) : (
														<Gift className="mr-1.5 h-3.5 w-3.5" />
													)}
													{isRedeeming ? "Redeeming..." : "Redeem"}
												</Button>
											</div>
										</div>
									);
								})}
					</div>
				)}

				{activeTab === "history" && (
					<div
						className="space-y-4"
						style={{ animation: "brick-stagger 0.5s ease-out 0.15s both" }}
					>
						{historyLoading &&
							Array.from({ length: 3 }).map((_, i) => (
								<div
									className="h-20 animate-pulse rounded-xl border-2 border-border bg-card shadow-[3px_3px_0px_0px_rgba(0,0,0,0.1)]"
									key={`hist-skel-${i.toString()}`}
								/>
							))}
						{!historyLoading && historyData?.data.length === 0 && (
							<div className="flex flex-col items-center justify-center gap-4 py-16">
								<div className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-border bg-muted/30">
									<History className="h-8 w-8 text-muted-foreground" />
								</div>
								<p className="font-bold text-muted-foreground">
									No redemption history yet
								</p>
								<p className="font-medium text-muted-foreground text-sm">
									Redeem items from the catalog to see them here
								</p>
							</div>
						)}
						{!historyLoading && (historyData?.data.length ?? 0) > 0 && (
							<>
								{historyData?.data.map((redemption) => {
									const typeConfig =
										ITEM_TYPE_CONFIG[redemption.itemType] ??
										ITEM_TYPE_CONFIG.BADGE;
									const statusConfig =
										STATUS_CONFIG[redemption.status] ?? STATUS_CONFIG.COMPLETED;

									return (
										<div
											className="flex items-center gap-4 rounded-xl border-2 border-border bg-card p-4 shadow-[3px_3px_0px_0px_rgba(0,0,0,0.1)]"
											key={redemption.id}
										>
											<div
												className={cn(
													"flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2",
													typeConfig.className
												)}
											>
												{typeConfig.icon}
											</div>
											<div className="flex-1">
												<p className="font-bold text-sm">{redemption.itemId}</p>
												<div className="mt-1 flex items-center gap-2">
													<Badge
														className={cn(
															"rounded-lg border-2 px-2 py-0.5 font-bold text-xs",
															statusConfig.className
														)}
														variant="outline"
													>
														{statusConfig.label}
													</Badge>
													<span className="font-medium text-muted-foreground text-xs">
														<Calendar className="mr-1 inline h-3 w-3" />
														{formatRelativeDate(redemption.createdAt)}
													</span>
												</div>
											</div>
											<div className="flex items-center gap-1.5">
												<Coins className="h-4 w-4 text-primary" />
												<span className="font-black text-primary">
													-{redemption.pointsCost}
												</span>
											</div>
										</div>
									);
								})}

								{historyData && historyData.pagination.totalPages > 1 && (
									<div className="flex items-center justify-center gap-2 pt-4">
										<Button
											className="rounded-lg border-2 border-border font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]"
											disabled={historyPage <= 1}
											onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
											size="sm"
											variant="outline"
										>
											Previous
										</Button>
										<span className="font-semibold text-muted-foreground text-sm">
											Page {historyData.pagination.page} of{" "}
											{historyData.pagination.totalPages}
										</span>
										<Button
											className="rounded-lg border-2 border-border font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]"
											disabled={
												historyPage >= historyData.pagination.totalPages
											}
											onClick={() => setHistoryPage((p) => p + 1)}
											size="sm"
											variant="outline"
										>
											Next
										</Button>
									</div>
								)}
							</>
						)}
					</div>
				)}
			</main>
		</div>
	);
}
