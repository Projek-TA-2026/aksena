"use client";

import { useQuery } from "@tanstack/react-query";
import {
	ArrowLeft,
	ArrowRightLeft,
	Blocks,
	BookOpen,
	Clock,
	Gift,
	Heart,
	MapPin,
	Sparkles,
	User,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { ExchangeActions } from "@/components/exchanges/exchange-actions";
import { ExchangeDetailSkeleton } from "@/components/exchanges/exchange-detail-skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { authClient } from "@/lib/auth-client";
import { getInitials, getUserAvatarUrl } from "@/lib/image";
import { cn } from "@/lib/utils";
import { orpc } from "@/utils/orpc";

export type ExchangeType = "DONATION" | "EXCHANGE" | "BOTH";
export type ExchangeCondition =
	| "LIKE_NEW"
	| "VERY_GOOD"
	| "GOOD"
	| "ACCEPTABLE";
export type RequestStatus = "PENDING" | "ACCEPTED" | "REJECTED" | "COMPLETED";

export const CONDITION_LABELS: Record<ExchangeCondition, string> = {
	LIKE_NEW: "Like New",
	VERY_GOOD: "Very Good",
	GOOD: "Good",
	ACCEPTABLE: "Acceptable",
};

export const TYPE_CONFIG: Record<
	ExchangeType,
	{ label: string; className: string; icon: React.ReactNode }
> = {
	DONATION: {
		label: "Donation",
		className: "border-green-500/40 bg-green-500/15 text-green-500",
		icon: <Gift className="h-3.5 w-3.5" />,
	},
	EXCHANGE: {
		label: "Exchange",
		className: "border-primary/40 bg-primary/15 text-primary",
		icon: <ArrowRightLeft className="h-3.5 w-3.5" />,
	},
	BOTH: {
		label: "Both",
		className: "border-accent/40 bg-accent/15 text-accent",
		icon: <Heart className="h-3.5 w-3.5" />,
	},
};

export const REQUEST_STATUS_CONFIG: Record<
	RequestStatus,
	{ label: string; className: string }
> = {
	PENDING: {
		label: "Pending",
		className: "border-amber-500/40 bg-amber-500/15 text-amber-500",
	},
	ACCEPTED: {
		label: "Accepted",
		className: "border-green-500/40 bg-green-500/15 text-green-500",
	},
	REJECTED: {
		label: "Rejected",
		className: "border-destructive/40 bg-destructive/15 text-destructive",
	},
	COMPLETED: {
		label: "Completed",
		className: "border-primary/40 bg-primary/15 text-primary",
	},
};

export function formatRelativeDate(date: Date | string): string {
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
	if (diffDays < 365) {
		return `${Math.floor(diffDays / 30)} months ago`;
	}
	return `${Math.floor(diffDays / 365)} years ago`;
}

function LegoStudStrip({
	count = 6,
	className,
}: {
	count?: number;
	className?: string;
}) {
	return (
		<div className={cn("flex items-center gap-2", className)}>
			{Array.from({ length: count }).map((_, i) => (
				<div
					className="h-2.5 w-2.5 rounded-full bg-foreground/[0.06]"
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

interface ExchangeDetailProps {
	id: string;
}

export function ExchangeDetail({ id }: ExchangeDetailProps) {
	const router = useRouter();
	const { data: session } = authClient.useSession();

	const {
		data: exchange,
		isLoading,
		error,
	} = useQuery(orpc.exchange.getById.queryOptions({ input: { id } }));

	if (isLoading) {
		return (
			<div className="min-h-screen bg-background text-foreground">
				<header className="sticky top-0 z-50 flex h-16 items-center border-border border-b-2 bg-card px-4 md:px-8">
					<Button
						className="gap-2 rounded-lg border-2 border-border font-bold"
						disabled
						variant="ghost"
					>
						<ArrowLeft className="h-4 w-4" />
						Back
					</Button>
				</header>
				<main className="container mx-auto max-w-5xl px-4 py-8 md:px-6">
					<ExchangeDetailSkeleton />
				</main>
			</div>
		);
	}

	if (error || !exchange) {
		return (
			<div className="min-h-screen bg-background text-foreground">
				<header className="sticky top-0 z-50 flex h-16 items-center border-border border-b-2 bg-card px-4 md:px-8">
					<Button
						className="gap-2 rounded-lg border-2 border-border font-bold"
						onClick={() => router.back()}
						variant="ghost"
					>
						<ArrowLeft className="h-4 w-4" />
						Back
					</Button>
				</header>
				<main className="flex min-h-[50vh] flex-col items-center justify-center gap-4">
					<div className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-destructive/30 bg-destructive/10">
						<Sparkles className="h-8 w-8 text-destructive" />
					</div>
					<p className="font-bold text-lg text-muted-foreground">
						Exchange not found
					</p>
					<Button
						className="rounded-lg border-2 border-border font-bold shadow-[3px_3px_0px_0px_rgba(0,0,0,0.15)]"
						onClick={() => router.back()}
						variant="outline"
					>
						Go Back
					</Button>
				</main>
			</div>
		);
	}

	const typeConfig =
		TYPE_CONFIG[exchange.type as ExchangeType] ?? TYPE_CONFIG.EXCHANGE;
	const conditionLabel =
		CONDITION_LABELS[exchange.condition as ExchangeCondition] ??
		exchange.condition;

	return (
		<div className="min-h-screen bg-background text-foreground">
			<header className="sticky top-0 z-50 flex h-16 items-center border-border border-b-2 bg-card px-4 md:px-8">
				<Button
					className="gap-2 rounded-lg border-2 border-border font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]"
					onClick={() => router.back()}
					variant="ghost"
				>
					<ArrowLeft className="h-4 w-4" />
					Back
				</Button>
			</header>

			<main className="container mx-auto max-w-5xl px-4 py-8 md:px-6">
				<div className="space-y-8">
					<div
						className="relative overflow-hidden rounded-2xl border-2 border-border bg-card p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.1)]"
						style={{ animation: "lego-pop 0.5s ease-out both" }}
					>
						<LegoStudStrip
							className="absolute top-3 left-3 opacity-60"
							count={4}
						/>
						<LegoStudStrip
							className="absolute right-3 bottom-3 opacity-60"
							count={4}
						/>

						<div className="relative space-y-4">
							<div className="flex items-start gap-4">
								<div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border-2 border-primary bg-primary/20 text-primary shadow-sm">
									<Blocks className="h-7 w-7" />
								</div>
								<div className="flex-1 space-y-3">
									<h1 className="font-black text-2xl leading-tight tracking-tight md:text-3xl">
										{exchange.title}
									</h1>
									<div className="flex flex-wrap items-center gap-2">
										<Badge
											className={cn(
												"flex items-center gap-1.5 rounded-lg border-2 px-3 py-1 font-bold text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]",
												typeConfig.className
											)}
											variant="outline"
										>
											{typeConfig.icon}
											{typeConfig.label}
										</Badge>
										<Badge
											className="rounded-lg border-2 border-border bg-muted/50 px-3 py-1 font-bold text-muted-foreground text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]"
											variant="outline"
										>
											{conditionLabel}
										</Badge>
										{exchange.isFree && (
											<Badge
												className="rounded-lg border-2 border-green-500/40 bg-green-500/15 px-3 py-1 font-bold text-green-500 text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]"
												variant="outline"
											>
												Free
											</Badge>
										)}
									</div>
								</div>
							</div>
						</div>
					</div>

					{exchange.description && (
						<div
							className="rounded-xl border-2 border-border bg-card p-5 shadow-[3px_3px_0px_0px_rgba(0,0,0,0.1)]"
							style={{ animation: "brick-stagger 0.5s ease-out 0.1s both" }}
						>
							<p className="text-base text-muted-foreground leading-relaxed">
								{exchange.description}
							</p>
						</div>
					)}

					<div
						className="flex flex-wrap items-center gap-4"
						style={{ animation: "brick-stagger 0.5s ease-out 0.15s both" }}
					>
						{exchange.location && (
							<div className="flex items-center gap-2 rounded-lg border-2 border-border bg-card px-4 py-2.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]">
								<MapPin className="h-4 w-4 shrink-0 text-primary" />
								<span className="font-semibold text-sm">
									{exchange.location}
								</span>
							</div>
						)}
						<div className="flex items-center gap-2 rounded-lg border-2 border-border bg-card px-4 py-2.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]">
							<Clock className="h-4 w-4 shrink-0 text-muted-foreground" />
							<span className="font-semibold text-muted-foreground text-sm">
								{formatRelativeDate(exchange.createdAt)}
							</span>
						</div>
					</div>

					<Separator className="border-border" />

					<Card
						className="border-2 border-border bg-card shadow-[3px_3px_0px_0px_rgba(0,0,0,0.1)]"
						style={{ animation: "brick-stagger 0.5s ease-out 0.2s both" }}
					>
						<CardHeader className="pb-3">
							<CardTitle className="flex items-center gap-2 font-extrabold text-base">
								<User className="h-4 w-4 text-muted-foreground" />
								Posted by
							</CardTitle>
						</CardHeader>
						<CardContent>
							<div className="flex items-center gap-3">
								<Avatar className="h-11 w-11 border-2 border-border shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]">
									<AvatarImage
										alt={exchange.owner.name ?? "User"}
										src={getUserAvatarUrl(exchange.owner.image)}
									/>
									<AvatarFallback className="bg-muted font-bold text-muted-foreground text-sm">
										{getInitials(exchange.owner.name)}
									</AvatarFallback>
								</Avatar>
								<span className="font-bold text-foreground">
									{exchange.owner.name ?? "Unknown user"}
								</span>
							</div>
						</CardContent>
					</Card>

					{exchange.books.length > 0 && (
						<Card
							className="border-2 border-border bg-card shadow-[3px_3px_0px_0px_rgba(0,0,0,0.1)]"
							style={{ animation: "brick-stagger 0.5s ease-out 0.25s both" }}
						>
							<CardHeader className="pb-3">
								<CardTitle className="flex items-center gap-2 font-extrabold text-base">
									<BookOpen className="h-4 w-4 text-muted-foreground" />
									Books ({exchange.books.length})
								</CardTitle>
							</CardHeader>
							<CardContent>
								<ul className="divide-y divide-border/60">
									{exchange.books.map((book) => (
										<li
											className="flex flex-col gap-0.5 py-3 first:pt-0 last:pb-0"
											key={book.id}
										>
											<span className="font-bold text-foreground text-sm">
												{book.title}
											</span>
											{book.author && (
												<span className="font-medium text-muted-foreground text-xs">
													{book.author}
												</span>
											)}
										</li>
									))}
								</ul>
							</CardContent>
						</Card>
					)}

					{exchange.requests.length > 0 && (
						<Card
							className="border-2 border-border bg-card shadow-[3px_3px_0px_0px_rgba(0,0,0,0.1)]"
							style={{ animation: "brick-stagger 0.5s ease-out 0.3s both" }}
						>
							<CardHeader className="pb-3">
								<CardTitle className="flex items-center gap-2 font-extrabold text-base">
									<ArrowRightLeft className="h-4 w-4 text-muted-foreground" />
									Requests ({exchange.requests.length})
								</CardTitle>
							</CardHeader>
							<CardContent>
								<ul className="divide-y divide-border/60">
									{exchange.requests.map((request) => {
										const statusConfig =
											REQUEST_STATUS_CONFIG[request.status as RequestStatus] ??
											REQUEST_STATUS_CONFIG.PENDING;
										return (
											<li
												className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0"
												key={request.id}
											>
												<div className="flex items-center justify-between gap-2">
													<div className="flex items-center gap-2">
														<Avatar className="h-8 w-8 border-2 border-border shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]">
															<AvatarImage
																alt={request.requester.name ?? "User"}
																src={getUserAvatarUrl(request.requester.image)}
															/>
															<AvatarFallback className="bg-muted font-bold text-muted-foreground text-xs">
																{getInitials(request.requester.name)}
															</AvatarFallback>
														</Avatar>
														<span className="font-bold text-foreground text-sm">
															{request.requester.name ?? "Unknown user"}
														</span>
													</div>
													<Badge
														className={cn(
															"rounded-lg border-2 px-2.5 py-1 font-bold text-xs shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]",
															statusConfig.className
														)}
														variant="outline"
													>
														{statusConfig.label}
													</Badge>
												</div>
												{request.message && (
													<p className="rounded-lg border-2 border-border border-dashed bg-muted/30 p-3 font-medium text-muted-foreground text-sm leading-relaxed">
														{request.message}
													</p>
												)}
												<span className="font-medium text-muted-foreground text-xs">
													{formatRelativeDate(request.createdAt)}
												</span>
											</li>
										);
									})}
								</ul>
							</CardContent>
						</Card>
					)}

					{session?.user?.id && <Separator className="border-border" />}

					{session?.user?.id && (
						<ExchangeActions
							currentUserId={session.user.id}
							exchange={exchange}
						/>
					)}
				</div>
			</main>
		</div>
	);
}
