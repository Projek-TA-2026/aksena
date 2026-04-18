"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import {
	AlertTriangle,
	ExternalLink,
	RefreshCw,
	ShoppingCart,
	Star,
	Store,
} from "lucide-react";
import { invalidateOptimisticQuery } from "@/components/brainrot/optimistic-infinite-cache";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { orpc } from "@/utils/orpc";

type Platform = "TOKOPEDIA" | "SHOPEE";

interface MarketplacePrice {
	id: string;
	platform: Platform;
	title: string;
	price: number;
	originalPrice?: number | null;
	url: string;
	affiliateUrl?: string | null;
	sellerName?: string | null;
	sellerRating?: number | null;
	stock?: number | null;
	lastFetchedAt: string;
}

type ProviderStatusCode =
	| "OK"
	| "NO_RESULTS"
	| "CREDENTIAL_MISSING"
	| "RATE_LIMITED"
	| "PROVIDER_ERROR";

interface MarketplaceProviderStatus {
	platform: Platform;
	code: ProviderStatusCode;
	message: string | null;
}

function getProviderStatusClassName(code: ProviderStatusCode): string {
	if (code === "CREDENTIAL_MISSING") {
		return "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300";
	}

	if (code === "RATE_LIMITED") {
		return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300";
	}

	if (code === "PROVIDER_ERROR") {
		return "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300";
	}

	return "border-border bg-muted/40 text-muted-foreground";
}

function getProviderStatusLabel(code: ProviderStatusCode): string {
	if (code === "CREDENTIAL_MISSING") {
		return "Credentials not configured";
	}

	if (code === "RATE_LIMITED") {
		return "Rate limited";
	}

	if (code === "PROVIDER_ERROR") {
		return "Provider error";
	}

	if (code === "NO_RESULTS") {
		return "No results";
	}

	return "Ready";
}

function ProviderStatusPanel({
	statuses,
}: {
	statuses: MarketplaceProviderStatus[];
}) {
	const nonOkStatuses = statuses.filter((status) => status.code !== "OK");

	if (nonOkStatuses.length === 0) {
		return null;
	}

	return (
		<div className="space-y-2">
			{nonOkStatuses.map((status) => (
				<div
					className={`rounded-lg border px-3 py-2 ${getProviderStatusClassName(status.code)}`}
					key={`${status.platform}-${status.code}`}
				>
					<div className="flex items-start gap-2">
						<AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
						<div className="space-y-0.5">
							<p className="font-semibold text-xs">
								{status.platform === "TOKOPEDIA" ? "Tokopedia" : "Shopee"}:{" "}
								{getProviderStatusLabel(status.code)}
							</p>
							<p className="text-xs">
								{status.message ??
									"Unable to fetch listings from this provider."}
							</p>
						</div>
					</div>
				</div>
			))}
		</div>
	);
}

interface MarketplacePricesProps {
	bookId: string;
}

function formatPrice(price: number): string {
	return new Intl.NumberFormat("id-ID", {
		style: "currency",
		currency: "IDR",
		minimumFractionDigits: 0,
		maximumFractionDigits: 0,
	}).format(price);
}

function formatDiscount(price: number, originalPrice: number): number {
	if (originalPrice <= 0) {
		return 0;
	}
	return Math.round(((originalPrice - price) / originalPrice) * 100);
}

function PlatformIcon() {
	return <Store className="h-4 w-4" />;
}

function PlatformBadge({ platform }: { platform: Platform }) {
	const isTokopedia = platform === "TOKOPEDIA";
	return (
		<Badge
			className={
				isTokopedia
					? "border-green-600 bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-400"
					: "border-orange-600 bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-400"
			}
		>
			{isTokopedia ? "Tokopedia" : "Shopee"}
		</Badge>
	);
}

function SellerRating({ rating }: { rating: number | null | undefined }) {
	if (!rating) {
		return null;
	}

	return (
		<div className="flex items-center gap-1">
			<Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
			<span className="font-medium text-xs">{rating.toFixed(1)}</span>
		</div>
	);
}

function ListingCard({ listing }: { listing: MarketplacePrice }) {
	const discount = listing.originalPrice
		? formatDiscount(listing.price, listing.originalPrice)
		: 0;
	const href = listing.affiliateUrl || listing.url;

	return (
		<div className="flex items-center gap-3 rounded-lg border-2 border-border bg-muted/30 p-3 transition-all hover:border-primary/30 hover:shadow-sm">
			<div className="flex flex-1 flex-col gap-1.5">
				<div className="flex items-center gap-2">
					<PlatformIcon />
					<PlatformBadge platform={listing.platform} />
					{discount > 0 && (
						<Badge className="border-red-200 bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400">
							-{discount}%
						</Badge>
					)}
				</div>
				<p className="line-clamp-1 font-medium text-sm">{listing.title}</p>
				<div className="flex items-center gap-3">
					<span className="font-bold text-sm">
						{formatPrice(listing.price)}
					</span>
					{listing.originalPrice && discount > 0 && (
						<span className="text-muted-foreground text-xs line-through">
							{formatPrice(listing.originalPrice)}
						</span>
					)}
				</div>
				<div className="flex items-center gap-3">
					{listing.sellerName && (
						<span className="text-muted-foreground text-xs">
							{listing.sellerName}
						</span>
					)}
					<SellerRating rating={listing.sellerRating} />
					{listing.stock !== null &&
						listing.stock !== undefined &&
						listing.stock > 0 && (
							<span className="text-muted-foreground text-xs">
								{listing.stock} left
							</span>
						)}
				</div>
			</div>
			<a
				className="inline-block"
				href={href}
				rel="noopener noreferrer"
				target="_blank"
			>
				<Button className="gap-1.5" size="sm" variant="outline">
					<ExternalLink className="h-3.5 w-3.5" />
					Visit
				</Button>
			</a>
		</div>
	);
}

function LoadingSkeleton() {
	return (
		<div className="space-y-3">
			{Array.from({ length: 3 }).map((_, i) => (
				<div
					className="flex items-center gap-3 rounded-lg border-2 border-border p-3"
					key={`marketplace-skeleton-${i.toString()}`}
				>
					<div className="flex flex-1 flex-col gap-2">
						<Skeleton className="h-4 w-24" />
						<Skeleton className="h-4 w-full" />
						<Skeleton className="h-4 w-32" />
					</div>
					<Skeleton className="h-8 w-16" />
				</div>
			))}
		</div>
	);
}

function ListingsContent({
	tokopediaListings,
	shopeeListings,
}: {
	tokopediaListings: MarketplacePrice[];
	shopeeListings: MarketplacePrice[];
}) {
	return (
		<div className="space-y-4">
			{tokopediaListings.length > 0 && (
				<div className="space-y-2">
					<div className="flex items-center gap-2">
						<PlatformBadge platform="TOKOPEDIA" />
						<span className="text-muted-foreground text-xs">
							{tokopediaListings.length} listing
							{tokopediaListings.length > 1 ? "s" : ""}
						</span>
					</div>
					{tokopediaListings.map((listing) => (
						<ListingCard key={listing.id} listing={listing} />
					))}
				</div>
			)}
			{shopeeListings.length > 0 && (
				<div className="space-y-2">
					<div className="flex items-center gap-2">
						<PlatformBadge platform="SHOPEE" />
						<span className="text-muted-foreground text-xs">
							{shopeeListings.length} listing
							{shopeeListings.length > 1 ? "s" : ""}
						</span>
					</div>
					{shopeeListings.map((listing) => (
						<ListingCard key={listing.id} listing={listing} />
					))}
				</div>
			)}
		</div>
	);
}

export function MarketplacePrices({ bookId }: MarketplacePricesProps) {
	const { data: marketplaceData, isLoading } = useQuery(
		orpc.marketplace.getPrices.queryOptions({
			input: { bookId },
		})
	);

	const refreshMutation = useMutation(
		orpc.marketplace.refreshPrices.mutationOptions({
			onSuccess: () => {
				invalidateOptimisticQuery(
					orpc.marketplace.getPrices.queryKey({
						input: { bookId },
					})
				);
			},
		})
	);

	const listings = marketplaceData?.listings ?? [];
	const providerStatus = marketplaceData?.providerStatus ?? [];

	const tokopediaListings =
		listings?.filter((l) => l.platform === "TOKOPEDIA") ?? [];
	const shopeeListings = listings?.filter((l) => l.platform === "SHOPEE") ?? [];
	const hasProviderErrors = providerStatus.some((status) => {
		return (
			status.code === "CREDENTIAL_MISSING" ||
			status.code === "RATE_LIMITED" ||
			status.code === "PROVIDER_ERROR"
		);
	});
	const hasListings = tokopediaListings.length > 0 || shopeeListings.length > 0;

	const handleRefresh = () => {
		refreshMutation.mutate({ bookId });
	};

	function renderContent() {
		if (isLoading) {
			return <LoadingSkeleton />;
		}

		if (hasListings) {
			return (
				<div className="space-y-4">
					<ProviderStatusPanel statuses={providerStatus} />
					<ListingsContent
						shopeeListings={shopeeListings}
						tokopediaListings={tokopediaListings}
					/>
				</div>
			);
		}

		if (hasProviderErrors) {
			return (
				<div className="space-y-4 py-2">
					<ProviderStatusPanel statuses={providerStatus} />
					<div className="flex flex-col items-center justify-center gap-2 py-4 text-center">
						<p className="font-medium text-muted-foreground text-sm">
							Marketplace data could not be retrieved right now.
						</p>
						<Button
							className="mt-1"
							disabled={refreshMutation.isPending}
							onClick={handleRefresh}
							size="sm"
							variant="outline"
						>
							Retry
						</Button>
					</div>
				</div>
			);
		}

		return (
			<div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
				<Store className="h-8 w-8 text-muted-foreground/40" />
				<p className="font-medium text-muted-foreground text-sm">
					No marketplace listings found
				</p>
				<Button
					className="mt-2"
					disabled={refreshMutation.isPending}
					onClick={handleRefresh}
					size="sm"
					variant="outline"
				>
					Search Marketplaces
				</Button>
			</div>
		);
	}

	return (
		<Card>
			<CardHeader>
				<div className="flex items-center justify-between">
					<CardTitle className="flex items-center gap-2">
						<ShoppingCart className="h-4 w-4" />
						Available on Marketplace
					</CardTitle>
					<Button
						className="gap-1.5"
						disabled={refreshMutation.isPending}
						onClick={handleRefresh}
						size="sm"
						variant="ghost"
					>
						<RefreshCw
							className={`h-3.5 w-3.5 ${refreshMutation.isPending ? "animate-spin" : ""}`}
						/>
						Refresh
					</Button>
				</div>
			</CardHeader>
			<CardContent>{renderContent()}</CardContent>
		</Card>
	);
}
