"use client";

import { useQuery } from "@tanstack/react-query";
import {
	Bell,
	Blocks,
	Filter,
	Plus,
	Search,
	Sparkles,
	Zap,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { ExchangeBookCard } from "@/components/exchanges/exchange-book-card";
import { MostWantedCard } from "@/components/exchanges/most-wanted-card";
import { ActiveRequests } from "@/components/exchanges-sidebar-items/active-requests";
import { LocationMatching } from "@/components/exchanges-sidebar-items/location-matching";
import { RecentHistory } from "@/components/exchanges-sidebar-items/recent-history";
import { RightSidebar } from "@/components/right-sidebar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { useGeolocation } from "@/hooks/use-geolocation";
import { authClient } from "@/lib/auth-client";
import { calculateDistance, formatDistance } from "@/lib/geo";
import { getInitials, getUserAvatarUrl } from "@/lib/image";
import { cn } from "@/lib/utils";
import { orpc } from "@/utils/orpc";

const EXCHANGE_FILTERS = ["Nearest", "New Arrivals", "Fiksi", "Non-Fiksi"];

function getPopularityBadge(
	count: number
): "High Demand" | "Trending" | "Popular" {
	if (count >= 5) {
		return "High Demand";
	}
	if (count >= 3) {
		return "Trending";
	}
	return "Popular";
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

function LegoBrickDecor({ className }: { className?: string }) {
	return (
		<div className={cn("grid grid-cols-3 gap-1.5 opacity-[0.04]", className)}>
			{Array.from({ length: 6 }).map((_, i) => (
				<div
					className="h-3 w-3 rounded-full bg-foreground"
					key={`brick-decor-${i.toString()}`}
				/>
			))}
		</div>
	);
}

export function ExchangesPageClient() {
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();
	const searchQuery = searchParams.get("q") ?? "";
	const normalizedQuery = searchQuery.trim().toLowerCase();

	const session = authClient.useSession();
	const geo = useGeolocation();
	const { data: mostWanted } = useQuery(
		orpc.exchange.getMostWanted.queryOptions({ input: { limit: 5 } })
	);
	const { data: exchangeList } = useQuery(
		orpc.exchange.getAll.queryOptions({ input: {} })
	);
	const { data: myRequests } = useQuery(
		orpc.exchange.getMyRequests.queryOptions()
	);
	const { data: exchangeHistory } = useQuery(
		orpc.user.getExchangeHistory.queryOptions()
	);

	const currentUserId = session.data?.user.id ?? "";

	const updateSearchQuery = useCallback(
		(nextValue: string) => {
			const params = new URLSearchParams(searchParams.toString());
			const trimmedValue = nextValue.trim();

			if (trimmedValue.length > 0) {
				params.set("q", nextValue);
			} else {
				params.delete("q");
			}

			const queryString = params.toString();
			const url = queryString ? `${pathname}?${queryString}` : pathname;
			window.history.replaceState(null, "", url);
		},
		[pathname, searchParams]
	);

	const filteredMostWanted = useMemo(() => {
		if (!(mostWanted && normalizedQuery)) {
			return mostWanted;
		}

		return mostWanted.filter((item) => {
			return [item.title, item.author].some((value) => {
				return value?.toLowerCase().includes(normalizedQuery);
			});
		});
	}, [mostWanted, normalizedQuery]);

	const allExchanges = exchangeList?.exchanges;
	const filteredExchanges = useMemo(() => {
		if (!allExchanges) {
			return [];
		}

		if (!normalizedQuery) {
			return allExchanges;
		}

		return allExchanges.filter((exchange) => {
			const searchableValues = [
				exchange.title,
				exchange.location,
				exchange.owner.name,
				exchange.books[0]?.title,
				exchange.books[0]?.author,
			];

			return searchableValues.some((value) => {
				return value?.toLowerCase().includes(normalizedQuery);
			});
		});
	}, [allExchanges, normalizedQuery]);

	const getExchangeDistance = (exchange: {
		latitude?: number | null;
		longitude?: number | null;
	}): string => {
		if (
			!(
				geo.latitude &&
				geo.longitude &&
				exchange.latitude &&
				exchange.longitude
			)
		) {
			return "Local";
		}
		const km = calculateDistance(
			geo.latitude,
			geo.longitude,
			exchange.latitude,
			exchange.longitude
		);
		return formatDistance(km);
	};

	const totalExchanges = filteredExchanges.length;
	const activeRequestCount = myRequests?.length ?? 0;

	return (
		<ProtectedRoute>
			<div className="flex h-full w-full">
				<div className="flex flex-1 flex-col overflow-hidden">
					<header className="relative z-20 border-border border-b-2 bg-card">
						<div className="container mx-auto flex items-center justify-between px-6 py-3">
							<div className="relative mr-4 w-full max-w-md flex-1 md:w-96 md:flex-none">
								<Search className="absolute inset-y-1.5 left-2.5 h-4 w-4 text-muted-foreground" />
								<Input
									className="rounded-lg border-2 border-border bg-muted/50 pl-9 font-medium"
									onChange={(event) => updateSearchQuery(event.target.value)}
									placeholder="Find books to trade..."
									value={searchQuery}
								/>
							</div>
							<Button
								className="relative shrink-0 rounded-lg border-2 border-border"
								onClick={() => router.push("/notifications?filter=unread")}
								size="icon-xl"
								variant="ghost"
							>
								<Bell />
								{activeRequestCount > 0 && (
									<span className="absolute top-1.5 right-1.5 h-2.5 w-2.5 animate-pulse rounded-full border-2 border-card bg-destructive" />
								)}
							</Button>
						</div>
					</header>

					<div className="flex-1 overflow-y-auto">
						<div className="container mx-auto space-y-8 p-6 pb-20">
							<div
								className="relative overflow-hidden rounded-2xl border-2 border-border bg-card p-6 shadow-md"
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
								<LegoBrickDecor className="absolute top-1/2 right-8 -translate-y-1/2" />

								<div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
									<div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
										<div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border-2 border-primary bg-primary/20 text-primary shadow-sm">
											<Blocks className="h-7 w-7" />
										</div>
										<div>
											<h1 className="font-black text-3xl leading-tight tracking-tight">
												Trading Post
											</h1>
											<p className="mt-1 font-medium text-muted-foreground text-sm">
												Swap books with builders nearby.
											</p>
										</div>
									</div>

									<div className="flex flex-col gap-3 sm:items-end">
										<Link href="/exchanges/new">
											<Button className="gap-2 rounded-lg border-2 border-border font-bold shadow-[3px_3px_0px_0px_rgba(0,0,0,0.15)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[1px_1px_0px_0px_rgba(0,0,0,0.15)]">
												<Plus className="h-4 w-4" />
												Post a Book
											</Button>
										</Link>
										<div className="flex items-center gap-2">
											<Badge
												className="gap-1.5 rounded-md border-2 border-border font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]"
												variant="secondary"
											>
												<Zap className="h-3 w-3" />
												{totalExchanges} Available
											</Badge>
											{activeRequestCount > 0 && (
												<Badge className="gap-1.5 rounded-md font-bold">
													<Sparkles className="h-3 w-3" />
													{activeRequestCount} Pending
												</Badge>
											)}
										</div>
									</div>
								</div>
							</div>

							{filteredMostWanted && filteredMostWanted.length > 0 && (
								<section
									style={{
										animation: "brick-stagger 0.5s ease-out 0.1s both",
									}}
								>
									<div className="mb-4 flex items-center justify-between">
										<div className="flex items-center gap-2">
											<div className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-destructive/30 bg-destructive/10 text-destructive">
												<Sparkles className="h-4 w-4" />
											</div>
											<h2 className="font-extrabold text-lg">Hot Picks</h2>
										</div>
										<Button
											className="h-auto p-0 font-bold text-primary"
											variant="link"
										>
											View all
										</Button>
									</div>

									<ScrollArea className="-mr-6 -ml-6 pr-0 pl-6">
										<div className="flex gap-4 pb-4">
											{filteredMostWanted.map((item, index) => (
												<MostWantedCard
													author={item.author ?? "Unknown"}
													badge={getPopularityBadge(item._count.exchangeId)}
													className="w-[300px]"
													image={item.coverUrl}
													key={item.title}
													rank={index + 1}
													requests={item._count.exchangeId}
													title={item.title}
												/>
											))}
										</div>
										<ScrollBar orientation="horizontal" />
									</ScrollArea>
								</section>
							)}

							<section
								style={{
									animation: "brick-stagger 0.5s ease-out 0.2s both",
								}}
							>
								<div className="mb-4 flex items-center gap-3 overflow-x-auto pb-2">
									<Button
										className="gap-2 rounded-lg border-2 border-border font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]"
										variant="default"
									>
										<Filter className="h-4 w-4" />
										Filters
									</Button>
									{EXCHANGE_FILTERS.map((filter) => (
										<Button
											className="rounded-lg border-2 border-border bg-card font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]"
											key={filter}
											variant="outline"
										>
											{filter}
										</Button>
									))}
								</div>
							</section>

							<section
								className="space-y-4"
								style={{
									animation: "brick-stagger 0.5s ease-out 0.3s both",
								}}
							>
								<div className="flex items-center gap-2">
									<div className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-primary/30 bg-primary/10 text-primary">
										<Blocks className="h-3.5 w-3.5" />
									</div>
									<h2 className="font-extrabold text-lg">
										Available for Trade
									</h2>
								</div>

								<div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4">
									{filteredExchanges.map((ex, index) => (
										<Link href={`/exchanges/${ex.id}`} key={ex.id}>
											<ExchangeBookCard
												author={ex.books[0]?.author ?? "Unknown"}
												badges={[]}
												className="h-full"
												distance={getExchangeDistance(ex)}
												image={ex.imageUrls[0] ?? ex.books[0]?.book?.coverUrl}
												index={index}
												title={ex.books[0]?.title ?? ex.title}
												user={{
													name: ex.owner.name,
													image: getUserAvatarUrl(ex.owner.image),
													avatarFallback: getInitials(ex.owner.name),
												}}
											/>
										</Link>
									))}
								</div>
								{filteredExchanges.length === 0 && normalizedQuery && (
									<div className="rounded-xl border-2 border-border border-dashed bg-card/70 p-6 text-center">
										<p className="font-bold text-muted-foreground text-sm">
											No exchanges matched "{searchQuery.trim()}".
										</p>
									</div>
								)}
							</section>
						</div>
					</div>
				</div>

				<RightSidebar>
					<ActiveRequests requests={myRequests ?? []} />
					<RecentHistory
						currentUserId={currentUserId}
						history={exchangeHistory ?? { asGiver: [], asReceiver: [] }}
					/>
					<LocationMatching />
				</RightSidebar>
			</div>
		</ProtectedRoute>
	);
}
