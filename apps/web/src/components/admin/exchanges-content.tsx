"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowRightLeft, Filter, Search, Settings, Trash2 } from "lucide-react";
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import { useState } from "react";
import { invalidateOptimisticQuery } from "@/components/brainrot/optimistic-infinite-cache";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { orpc } from "@/utils/orpc";

interface Exchange {
	id: string;
	title: string;
	type: "DONATION" | "EXCHANGE" | "BOTH";
	status:
		| "PENDING"
		| "ACTIVE"
		| "RESERVED"
		| "COMPLETED"
		| "CANCELLED"
		| "EXPIRED";
	createdAt: Date;
	owner: {
		id: string;
		name: string | null;
		email: string;
	};
	books: Array<{
		id: string;
		title: string;
		book: { id: string; title: string } | null;
	}>;
}

type StatusFilter = "ALL" | Exchange["status"];

const STATUS_FILTER_VALUES = [
	"ALL",
	"PENDING",
	"ACTIVE",
	"RESERVED",
	"COMPLETED",
	"CANCELLED",
	"EXPIRED",
] as const;

const STATUS_VARIANTS: Record<Exchange["status"], string> = {
	PENDING: "bg-yellow-500/10 text-yellow-600 dark:text-yellow-400",
	ACTIVE: "bg-green-500/10 text-green-600 dark:text-green-400",
	RESERVED: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
	COMPLETED: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
	CANCELLED: "bg-red-500/10 text-red-600 dark:text-red-400",
	EXPIRED: "bg-gray-500/10 text-gray-600 dark:text-gray-400",
};

const STATUS_LABELS: Record<Exchange["status"], string> = {
	PENDING: "Pending",
	ACTIVE: "Active",
	RESERVED: "Reserved",
	COMPLETED: "Completed",
	CANCELLED: "Cancelled",
	EXPIRED: "Expired",
};

const TYPE_LABELS: Record<Exchange["type"], string> = {
	DONATION: "Donation",
	EXCHANGE: "Exchange",
	BOTH: "Both",
};

const MODERATE_STATUS_OPTIONS: Array<{
	value: "ACTIVE" | "COMPLETED" | "CANCELLED" | "EXPIRED";
	label: string;
}> = [
	{ value: "ACTIVE", label: "Active" },
	{ value: "COMPLETED", label: "Completed" },
	{ value: "CANCELLED", label: "Cancelled" },
	{ value: "EXPIRED", label: "Expired" },
];

export function ExchangesContent() {
	const [{ q, status }, setSearchParams] = useQueryStates({
		q: parseAsString.withDefault("").withOptions({ history: "replace" }),
		status: parseAsStringLiteral(STATUS_FILTER_VALUES)
			.withDefault("ALL")
			.withOptions({ history: "replace" }),
	});
	const searchQuery = q;
	const statusFilter = status;
	const [moderateDialogOpen, setModerateDialogOpen] = useState(false);
	const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
	const [selectedExchange, setSelectedExchange] = useState<Exchange | null>(
		null
	);
	const [newStatus, setNewStatus] = useState<
		"ACTIVE" | "COMPLETED" | "CANCELLED" | "EXPIRED" | ""
	>("");

	const { data: exchanges, isLoading } = useQuery(
		orpc.admin.getAllExchanges.queryOptions()
	);

	const moderateMutation = useMutation(
		orpc.admin.moderateExchange.mutationOptions({
			onSuccess: () => {
				invalidateOptimisticQuery(
					orpc.admin.getAllExchanges.queryOptions().queryKey
				);
				setModerateDialogOpen(false);
				setSelectedExchange(null);
				setNewStatus("");
			},
		})
	);

	const deleteMutation = useMutation(
		orpc.admin.deleteExchange.mutationOptions({
			onSuccess: () => {
				invalidateOptimisticQuery(
					orpc.admin.getAllExchanges.queryOptions().queryKey
				);
				setDeleteDialogOpen(false);
				setSelectedExchange(null);
			},
		})
	);

	const filteredExchanges =
		exchanges?.filter((exchange) => {
			const query = searchQuery.toLowerCase();
			const matchesSearch =
				exchange.title.toLowerCase().includes(query) ||
				exchange.owner.name?.toLowerCase().includes(query) ||
				exchange.owner.email.toLowerCase().includes(query);
			const matchesStatus =
				statusFilter === "ALL" || exchange.status === statusFilter;
			return matchesSearch && matchesStatus;
		}) ?? [];

	const handleModerateClick = (exchange: Exchange) => {
		setSelectedExchange(exchange);
		const validStatuses = [
			"ACTIVE",
			"COMPLETED",
			"CANCELLED",
			"EXPIRED",
		] as const;
		const defaultStatus: "ACTIVE" | "COMPLETED" | "CANCELLED" | "EXPIRED" =
			validStatuses.includes(exchange.status as typeof defaultStatus)
				? (exchange.status as typeof defaultStatus)
				: "ACTIVE";
		setNewStatus(defaultStatus);
		setModerateDialogOpen(true);
	};

	const handleDeleteClick = (exchange: Exchange) => {
		setSelectedExchange(exchange);
		setDeleteDialogOpen(true);
	};

	const handleModerateConfirm = () => {
		if (selectedExchange && newStatus) {
			moderateMutation.mutate({
				exchangeId: selectedExchange.id,
				status: newStatus,
			});
		}
	};

	const handleDeleteConfirm = () => {
		if (selectedExchange) {
			deleteMutation.mutate({ exchangeId: selectedExchange.id });
		}
	};

	const formatDate = (date: Date) => {
		return new Date(date).toLocaleDateString("id-ID", {
			day: "numeric",
			month: "short",
			year: "numeric",
		});
	};

	return (
		<div className="flex h-full w-full flex-col">
			<header className="sticky top-0 z-10 border-border/40 border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
				<div className="container mx-auto flex items-center justify-between px-6 py-4">
					<div>
						<h1 className="flex items-center gap-2 font-bold text-2xl tracking-tight">
							<ArrowRightLeft className="h-6 w-6" />
							Manage Exchanges
						</h1>
						<p className="text-muted-foreground text-sm">
							Moderate and manage book exchange listings
						</p>
					</div>
				</div>
			</header>

			<div className="flex-1 overflow-y-auto">
				<div className="container mx-auto p-6">
					<div className="mb-6 flex flex-wrap items-center gap-4">
						<div className="relative max-w-md flex-1">
							<Search className="absolute inset-y-1.5 left-3 h-4 w-4 text-muted-foreground" />
							<Input
								className="pl-9"
								onChange={(e) => setSearchParams({ q: e.target.value })}
								placeholder="Search by title, owner name or email..."
								value={searchQuery}
							/>
						</div>
						<div className="flex items-center gap-2">
							<Filter className="h-4 w-4 text-muted-foreground" />
							<Select
								onValueChange={(value) =>
									setSearchParams({ status: value as StatusFilter })
								}
								value={statusFilter}
							>
								<SelectTrigger className="w-40">
									<SelectValue placeholder="Filter status" />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="ALL">All Status</SelectItem>
									{Object.entries(STATUS_LABELS).map(([value, label]) => (
										<SelectItem key={value} value={value}>
											{label}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
					</div>

					<div className="rounded-lg border bg-card">
						<div className="overflow-x-auto">
							<table className="w-full">
								<thead>
									<tr className="border-b bg-muted/50">
										<th className="px-4 py-3 text-left font-medium text-sm">
											Title
										</th>
										<th className="px-4 py-3 text-left font-medium text-sm">
											Owner
										</th>
										<th className="px-4 py-3 text-left font-medium text-sm">
											Type
										</th>
										<th className="px-4 py-3 text-left font-medium text-sm">
											Status
										</th>
										<th className="px-4 py-3 text-left font-medium text-sm">
											Created
										</th>
										<th className="px-4 py-3 text-right font-medium text-sm">
											Actions
										</th>
									</tr>
								</thead>
								<tbody>
									{isLoading && (
										<tr>
											<td
												className="px-4 py-8 text-center text-muted-foreground"
												colSpan={6}
											>
												Loading exchanges...
											</td>
										</tr>
									)}
									{!isLoading && filteredExchanges.length === 0 && (
										<tr>
											<td
												className="px-4 py-8 text-center text-muted-foreground"
												colSpan={6}
											>
												No exchanges found
											</td>
										</tr>
									)}
									{!isLoading &&
										filteredExchanges.length > 0 &&
										filteredExchanges.map((exchange) => (
											<tr
												className="border-b last:border-b-0"
												key={exchange.id}
											>
												<td className="px-4 py-3">
													<div className="max-w-[200px]">
														<p className="truncate font-medium text-sm">
															{exchange.title}
														</p>
														{exchange.books.length > 0 && (
															<p className="truncate text-muted-foreground text-xs">
																{exchange.books[0].book?.title ??
																	exchange.books[0].title}
															</p>
														)}
													</div>
												</td>
												<td className="px-4 py-3">
													<div>
														<p className="font-medium text-sm">
															{exchange.owner.name ?? "No name"}
														</p>
														<p className="text-muted-foreground text-xs">
															{exchange.owner.email}
														</p>
													</div>
												</td>
												<td className="px-4 py-3">
													<Badge variant="outline">
														{TYPE_LABELS[exchange.type]}
													</Badge>
												</td>
												<td className="px-4 py-3">
													<Badge className={STATUS_VARIANTS[exchange.status]}>
														{STATUS_LABELS[exchange.status]}
													</Badge>
												</td>
												<td className="px-4 py-3 text-muted-foreground text-sm">
													{formatDate(exchange.createdAt)}
												</td>
												<td className="px-4 py-3 text-right">
													<div className="flex items-center justify-end gap-2">
														<Button
															onClick={() => handleModerateClick(exchange)}
															size="sm"
															variant="outline"
														>
															<Settings className="mr-1 h-4 w-4" />
															Moderate
														</Button>
														<Button
															onClick={() => handleDeleteClick(exchange)}
															size="sm"
															variant="destructive"
														>
															<Trash2 className="mr-1 h-4 w-4" />
															Delete
														</Button>
													</div>
												</td>
											</tr>
										))}
								</tbody>
							</table>
						</div>
					</div>

					{filteredExchanges.length > 0 && (
						<p className="mt-4 text-muted-foreground text-sm">
							Showing {filteredExchanges.length} of {exchanges?.length ?? 0}{" "}
							exchanges
						</p>
					)}
				</div>
			</div>

			<Dialog onOpenChange={setModerateDialogOpen} open={moderateDialogOpen}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle className="flex items-center gap-2">
							<Settings className="h-5 w-5" />
							Moderate Exchange
						</DialogTitle>
						<DialogDescription>
							Change the status of this exchange listing.
						</DialogDescription>
					</DialogHeader>

					{selectedExchange && (
						<div className="rounded-lg border bg-muted/50 p-3">
							<p className="font-medium text-sm">{selectedExchange.title}</p>
							<p className="text-muted-foreground text-xs">
								by {selectedExchange.owner.name ?? "Unknown"} (
								{selectedExchange.owner.email})
							</p>
							<div className="mt-2 flex items-center gap-2">
								<Badge className={STATUS_VARIANTS[selectedExchange.status]}>
									{STATUS_LABELS[selectedExchange.status]}
								</Badge>
								<span className="text-muted-foreground text-xs">
									Current status
								</span>
							</div>
						</div>
					)}

					<div className="space-y-2">
						<label className="font-medium text-sm" htmlFor="status-select">
							New Status
						</label>
						<Select
							onValueChange={(value) => setNewStatus(value as typeof newStatus)}
							value={newStatus}
						>
							<SelectTrigger id="status-select">
								<SelectValue placeholder="Select new status" />
							</SelectTrigger>
							<SelectContent>
								{MODERATE_STATUS_OPTIONS.map((option) => (
									<SelectItem key={option.value} value={option.value}>
										{option.label}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>

					<DialogFooter>
						<Button
							onClick={() => setModerateDialogOpen(false)}
							variant="outline"
						>
							Cancel
						</Button>
						<Button
							disabled={!newStatus || moderateMutation.isPending}
							onClick={handleModerateConfirm}
						>
							{moderateMutation.isPending ? "Updating..." : "Update Status"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			<AlertDialog onOpenChange={setDeleteDialogOpen} open={deleteDialogOpen}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle className="flex items-center gap-2">
							<Trash2 className="h-5 w-5 text-destructive" />
							Delete Exchange
						</AlertDialogTitle>
						<AlertDialogDescription>
							Are you sure you want to delete this exchange? This action cannot
							be undone.
						</AlertDialogDescription>
					</AlertDialogHeader>

					{selectedExchange && (
						<div className="rounded-lg border bg-muted/50 p-3">
							<p className="font-medium text-sm">{selectedExchange.title}</p>
							<p className="text-muted-foreground text-xs">
								by {selectedExchange.owner.name ?? "Unknown"} (
								{selectedExchange.owner.email})
							</p>
						</div>
					)}

					<AlertDialogFooter>
						<AlertDialogCancel>Cancel</AlertDialogCancel>
						<AlertDialogAction
							disabled={deleteMutation.isPending}
							onClick={handleDeleteConfirm}
							variant="destructive"
						>
							{deleteMutation.isPending ? "Deleting..." : "Delete Exchange"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
