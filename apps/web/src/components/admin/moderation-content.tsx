"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import {
	AlertTriangle,
	CheckCircle,
	Eye,
	FileText,
	Loader2,
	MessageSquareWarning,
	Shield,
	Trash2,
	UserX,
	XCircle,
} from "lucide-react";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { invalidateOptimisticQuery } from "@/components/brainrot/optimistic-infinite-cache";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { orpc } from "@/utils/orpc";

const TYPE_VARIANTS: Record<string, string> = {
	DONATION: "bg-green-500/10 text-green-600 dark:text-green-400",
	EXCHANGE: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
	BOTH: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
};

const TYPE_LABELS: Record<string, string> = {
	DONATION: "Donation",
	EXCHANGE: "Exchange",
	BOTH: "Both",
};

const TAB_VALUES = ["pending", "reviews", "users"] as const;

export function ModerationContent() {
	const [tab, setTab] = useQueryState(
		"tab",
		parseAsStringLiteral(TAB_VALUES)
			.withDefault("pending")
			.withOptions({ history: "replace" })
	);

	const { data: queue, isLoading } = useQuery(
		orpc.admin.getModerationQueue.queryOptions()
	);

	const approveMutation = useMutation(
		orpc.admin.approveExchange.mutationOptions({
			onSuccess: () => {
				invalidateOptimisticQuery(
					orpc.admin.getModerationQueue.queryOptions().queryKey
				);
			},
		})
	);

	const rejectMutation = useMutation(
		orpc.admin.rejectExchange.mutationOptions({
			onSuccess: () => {
				invalidateOptimisticQuery(
					orpc.admin.getModerationQueue.queryOptions().queryKey
				);
			},
		})
	);

	const dismissReportMutation = useMutation(
		orpc.admin.dismissReport.mutationOptions({
			onSuccess: () => {
				invalidateOptimisticQuery(
					orpc.admin.getModerationQueue.queryOptions().queryKey
				);
			},
		})
	);

	const actionReportMutation = useMutation(
		orpc.admin.actionReport.mutationOptions({
			onSuccess: () => {
				invalidateOptimisticQuery(
					orpc.admin.getModerationQueue.queryOptions().queryKey
				);
			},
		})
	);

	const formatDate = (date: Date) => {
		return new Date(date).toLocaleDateString("id-ID", {
			day: "numeric",
			month: "short",
			year: "numeric",
			hour: "2-digit",
			minute: "2-digit",
		});
	};

	const pendingCount = queue?.pendingExchanges.length ?? 0;
	const reviewReportsCount = queue?.reportedReviews.length ?? 0;
	const userReportsCount = queue?.reportedUsers.length ?? 0;

	return (
		<div className="flex h-full w-full flex-col">
			<header className="sticky top-0 z-10 border-border/40 border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
				<div className="container mx-auto flex items-center justify-between px-6 py-4">
					<div>
						<h1 className="flex items-center gap-2 font-bold text-2xl tracking-tight">
							<Shield className="h-6 w-6" />
							Moderation Queue
						</h1>
						<p className="text-muted-foreground text-sm">
							Review and moderate reported content
						</p>
					</div>
				</div>
			</header>

			<div className="flex-1 overflow-y-auto">
				<div className="container mx-auto p-6">
					{isLoading ? (
						<div className="flex items-center justify-center py-12">
							<Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
						</div>
					) : (
						<Tabs
							className="w-full"
							onValueChange={(v) => setTab(v as typeof tab)}
							value={tab}
						>
							<TabsList className="mb-6">
								<TabsTrigger className="gap-2" value="pending">
									<FileText className="h-4 w-4" />
									Pending Exchanges
									{pendingCount > 0 && (
										<Badge className="ml-1" variant="secondary">
											{pendingCount}
										</Badge>
									)}
								</TabsTrigger>
								<TabsTrigger className="gap-2" value="reviews">
									<MessageSquareWarning className="h-4 w-4" />
									Reported Reviews
									{reviewReportsCount > 0 && (
										<Badge className="ml-1" variant="secondary">
											{reviewReportsCount}
										</Badge>
									)}
								</TabsTrigger>
								<TabsTrigger className="gap-2" value="users">
									<UserX className="h-4 w-4" />
									Reported Users
									{userReportsCount > 0 && (
										<Badge className="ml-1" variant="secondary">
											{userReportsCount}
										</Badge>
									)}
								</TabsTrigger>
							</TabsList>

							<TabsContent value="pending">
								{pendingCount === 0 ? (
									<Card>
										<CardContent className="flex flex-col items-center justify-center py-12">
											<CheckCircle className="mb-4 h-12 w-12 text-muted-foreground" />
											<p className="font-medium text-lg">All caught up!</p>
											<p className="text-muted-foreground text-sm">
												No pending exchanges to review
											</p>
										</CardContent>
									</Card>
								) : (
									<div className="grid gap-4">
										{queue?.pendingExchanges.map((exchange) => (
											<Card key={exchange.id}>
												<CardHeader>
													<div className="flex items-start justify-between">
														<div className="space-y-1">
															<CardTitle>{exchange.title}</CardTitle>
															<div className="flex items-center gap-2 text-muted-foreground text-sm">
																<span>
																	by {exchange.owner.name ?? "Unknown"}
																</span>
																<span>•</span>
																<span>{formatDate(exchange.createdAt)}</span>
															</div>
														</div>
														<Badge className={TYPE_VARIANTS[exchange.type]}>
															{TYPE_LABELS[exchange.type]}
														</Badge>
													</div>
												</CardHeader>
												<CardContent>
													{exchange.description && (
														<p className="mb-4 text-muted-foreground text-sm">
															{exchange.description}
														</p>
													)}
													{exchange.books.length > 0 && (
														<div className="mb-4">
															<p className="mb-1 font-medium text-sm">
																Books included:
															</p>
															<ul className="text-muted-foreground text-sm">
																{exchange.books.map((book) => (
																	<li key={book.id}>
																		• {book.book?.title ?? book.title}
																	</li>
																))}
															</ul>
														</div>
													)}
													{exchange.location && (
														<p className="mb-4 text-muted-foreground text-sm">
															Location: {exchange.location}
														</p>
													)}
													<div className="flex items-center gap-2">
														<Button
															disabled={approveMutation.isPending}
															onClick={() =>
																approveMutation.mutate({
																	exchangeId: exchange.id,
																})
															}
															size="sm"
															variant="default"
														>
															{approveMutation.isPending ? (
																<Loader2 className="mr-1 h-4 w-4 animate-spin" />
															) : (
																<CheckCircle className="mr-1 h-4 w-4" />
															)}
															Approve
														</Button>
														<Button
															disabled={rejectMutation.isPending}
															onClick={() =>
																rejectMutation.mutate({
																	exchangeId: exchange.id,
																})
															}
															size="sm"
															variant="destructive"
														>
															{rejectMutation.isPending ? (
																<Loader2 className="mr-1 h-4 w-4 animate-spin" />
															) : (
																<XCircle className="mr-1 h-4 w-4" />
															)}
															Reject
														</Button>
														<Button asChild size="sm" variant="outline">
															<a
																href={`/exchanges/${exchange.id}`}
																rel="noopener noreferrer"
																target="_blank"
															>
																<Eye className="mr-1 h-4 w-4" />
																View Details
															</a>
														</Button>
													</div>
												</CardContent>
											</Card>
										))}
									</div>
								)}
							</TabsContent>

							<TabsContent value="reviews">
								{reviewReportsCount === 0 ? (
									<Card>
										<CardContent className="flex flex-col items-center justify-center py-12">
											<CheckCircle className="mb-4 h-12 w-12 text-muted-foreground" />
											<p className="font-medium text-lg">No reported reviews</p>
											<p className="text-muted-foreground text-sm">
												All reviews have been reviewed
											</p>
										</CardContent>
									</Card>
								) : (
									<div className="grid gap-4">
										{queue?.reportedReviews.map((report) => (
											<Card key={report.id}>
												<CardHeader>
													<div className="flex items-start justify-between">
														<div className="space-y-1">
															<CardTitle className="text-base">
																Reported Review
															</CardTitle>
															<p className="text-muted-foreground text-sm">
																Reported by {report.reporter.name ?? "Unknown"}{" "}
																• {formatDate(report.createdAt)}
															</p>
														</div>
														<Badge
															className="bg-yellow-500/10 text-yellow-600 dark:text-yellow-400"
															variant="outline"
														>
															Pending
														</Badge>
													</div>
												</CardHeader>
												<CardContent>
													<div className="mb-4 rounded-lg border bg-muted/50 p-3">
														<div className="mb-2 flex items-center gap-2">
															<AlertTriangle className="h-4 w-4 text-yellow-500" />
															<span className="font-medium text-sm">
																Report Reason
															</span>
														</div>
														<p className="text-sm">{report.reason}</p>
													</div>
													<div className="flex items-center gap-2">
														<Button
															disabled={dismissReportMutation.isPending}
															onClick={() =>
																dismissReportMutation.mutate({
																	reportId: report.id,
																})
															}
															size="sm"
															variant="outline"
														>
															Dismiss
														</Button>
														<Button
															disabled={actionReportMutation.isPending}
															onClick={() =>
																actionReportMutation.mutate({
																	reportId: report.id,
																	action: "REMOVE",
																})
															}
															size="sm"
															variant="destructive"
														>
															<Trash2 className="mr-1 h-4 w-4" />
															Remove Review
														</Button>
													</div>
												</CardContent>
											</Card>
										))}
									</div>
								)}
							</TabsContent>

							<TabsContent value="users">
								{userReportsCount === 0 ? (
									<Card>
										<CardContent className="flex flex-col items-center justify-center py-12">
											<CheckCircle className="mb-4 h-12 w-12 text-muted-foreground" />
											<p className="font-medium text-lg">No reported users</p>
											<p className="text-muted-foreground text-sm">
												All user reports have been reviewed
											</p>
										</CardContent>
									</Card>
								) : (
									<div className="grid gap-4">
										{queue?.reportedUsers.map((report) => (
											<Card key={report.id}>
												<CardHeader>
													<div className="flex items-start justify-between">
														<div className="space-y-1">
															<CardTitle className="text-base">
																Reported User
															</CardTitle>
															<p className="text-muted-foreground text-sm">
																Reported by {report.reporter.name ?? "Unknown"}{" "}
																• {formatDate(report.createdAt)}
															</p>
														</div>
														<Badge
															className="bg-yellow-500/10 text-yellow-600 dark:text-yellow-400"
															variant="outline"
														>
															Pending
														</Badge>
													</div>
												</CardHeader>
												<CardContent>
													<div className="mb-4 rounded-lg border bg-muted/50 p-3">
														<div className="mb-2 flex items-center gap-2">
															<AlertTriangle className="h-4 w-4 text-yellow-500" />
															<span className="font-medium text-sm">
																Report Reason
															</span>
														</div>
														<p className="text-sm">{report.reason}</p>
													</div>
													<div className="flex items-center gap-2">
														<Button
															disabled={dismissReportMutation.isPending}
															onClick={() =>
																dismissReportMutation.mutate({
																	reportId: report.id,
																})
															}
															size="sm"
															variant="outline"
														>
															Dismiss
														</Button>
														<Button
															disabled={actionReportMutation.isPending}
															onClick={() =>
																actionReportMutation.mutate({
																	reportId: report.id,
																	action: "WARN",
																})
															}
															size="sm"
															variant="secondary"
														>
															Warn User
														</Button>
														<Button
															disabled={actionReportMutation.isPending}
															onClick={() =>
																actionReportMutation.mutate({
																	reportId: report.id,
																	action: "BAN",
																})
															}
															size="sm"
															variant="destructive"
														>
															<UserX className="mr-1 h-4 w-4" />
															Ban User
														</Button>
													</div>
												</CardContent>
											</Card>
										))}
									</div>
								)}
							</TabsContent>
						</Tabs>
					)}
				</div>
			</div>
		</div>
	);
}
