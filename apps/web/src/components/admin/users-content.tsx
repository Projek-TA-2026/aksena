"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { Search, Shield, UserX } from "lucide-react";
import { parseAsString, useQueryState } from "nuqs";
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { orpc } from "@/utils/orpc";
import type { User } from "./users-content.types";
import { TableBody } from "./users-table-body";

export function UsersContent() {
	const [searchQuery, setSearchQuery] = useQueryState(
		"q",
		parseAsString.withDefault("").withOptions({ history: "replace" })
	);
	const [banDialogOpen, setBanDialogOpen] = useState(false);
	const [unbanDialogOpen, setUnbanDialogOpen] = useState(false);
	const [selectedUser, setSelectedUser] = useState<User | null>(null);
	const [banReason, setBanReason] = useState("");

	const { data: users, isLoading } = useQuery(
		orpc.admin.getAllUsers.queryOptions()
	);

	const banMutation = useMutation(
		orpc.admin.banUser.mutationOptions({
			onSuccess: () => {
				invalidateOptimisticQuery(
					orpc.admin.getAllUsers.queryOptions().queryKey
				);
				setBanDialogOpen(false);
				setSelectedUser(null);
				setBanReason("");
			},
		})
	);

	const unbanMutation = useMutation(
		orpc.admin.unbanUser.mutationOptions({
			onSuccess: () => {
				invalidateOptimisticQuery(
					orpc.admin.getAllUsers.queryOptions().queryKey
				);
				setUnbanDialogOpen(false);
				setSelectedUser(null);
			},
		})
	);

	const filteredUsers =
		users?.filter((user) => {
			const query = searchQuery.toLowerCase();
			return (
				user.name?.toLowerCase().includes(query) ||
				user.email.toLowerCase().includes(query)
			);
		}) ?? [];

	const handleBanClick = (user: NonNullable<typeof selectedUser>) => {
		setSelectedUser(user);
		setBanDialogOpen(true);
	};

	const handleUnbanClick = (user: NonNullable<typeof selectedUser>) => {
		setSelectedUser(user);
		setUnbanDialogOpen(true);
	};

	const handleBanConfirm = () => {
		if (selectedUser && banReason.trim()) {
			banMutation.mutate({
				userId: selectedUser.id,
				reason: banReason.trim(),
			});
		}
	};

	const handleUnbanConfirm = () => {
		if (selectedUser) {
			unbanMutation.mutate({ userId: selectedUser.id });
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
						<h1 className="font-bold text-2xl tracking-tight">Manage Users</h1>
						<p className="text-muted-foreground text-sm">
							Ban or unban users from the platform
						</p>
					</div>
				</div>
			</header>

			<div className="flex-1 overflow-y-auto">
				<div className="container mx-auto p-6">
					<div className="mb-6">
						<div className="relative max-w-md">
							<Search className="absolute inset-y-1.5 left-3 h-4 w-4 text-muted-foreground" />
							<Input
								className="pl-9"
								onChange={(e) => setSearchQuery(e.target.value)}
								placeholder="Search by name or email..."
								value={searchQuery}
							/>
						</div>
					</div>

					<div className="rounded-lg border bg-card">
						<div className="overflow-x-auto">
							<table className="w-full">
								<thead>
									<tr className="border-b bg-muted/50">
										<th className="px-4 py-3 text-left font-medium text-sm">
											User
										</th>
										<th className="px-4 py-3 text-left font-medium text-sm">
											Email
										</th>
										<th className="px-4 py-3 text-left font-medium text-sm">
											Joined
										</th>
										<th className="px-4 py-3 text-left font-medium text-sm">
											Status
										</th>
										<th className="px-4 py-3 text-right font-medium text-sm">
											Actions
										</th>
									</tr>
								</thead>
								<tbody>
									<TableBody
										formatDate={formatDate}
										isLoading={isLoading}
										onBan={handleBanClick}
										onUnban={handleUnbanClick}
										users={filteredUsers}
									/>
								</tbody>
							</table>
						</div>
					</div>

					{filteredUsers.length > 0 && (
						<p className="mt-4 text-muted-foreground text-sm">
							Showing {filteredUsers.length} of {users?.length ?? 0} users
						</p>
					)}
				</div>
			</div>

			<Dialog onOpenChange={setBanDialogOpen} open={banDialogOpen}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle className="flex items-center gap-2">
							<UserX className="h-5 w-5 text-destructive" />
							Ban User
						</DialogTitle>
						<DialogDescription>
							Are you sure you want to ban this user? They will be immediately
							logged out and unable to access the platform.
						</DialogDescription>
					</DialogHeader>

					{selectedUser && (
						<div className="rounded-lg border bg-muted/50 p-3">
							<div className="flex items-center gap-3">
								<Avatar className="h-10 w-10">
									<AvatarImage src={selectedUser.image ?? undefined} />
									<AvatarFallback>
										{selectedUser.name?.slice(0, 2).toUpperCase() ?? "U"}
									</AvatarFallback>
								</Avatar>
								<div>
									<p className="font-medium text-sm">
										{selectedUser.name ?? "No name"}
									</p>
									<p className="text-muted-foreground text-xs">
										{selectedUser.email}
									</p>
								</div>
							</div>
						</div>
					)}

					<div className="space-y-2">
						<Label className="text-destructive" htmlFor="ban-reason">
							Ban Reason <span className="text-destructive">*</span>
						</Label>
						<Textarea
							className="min-h-[100px]"
							id="ban-reason"
							onChange={(e) => setBanReason(e.target.value)}
							placeholder="Enter the reason for banning this user..."
							value={banReason}
						/>
					</div>

					<DialogFooter>
						<Button onClick={() => setBanDialogOpen(false)} variant="outline">
							Cancel
						</Button>
						<Button
							disabled={!banReason.trim() || banMutation.isPending}
							onClick={handleBanConfirm}
							variant="destructive"
						>
							{banMutation.isPending ? "Banning..." : "Ban User"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			<AlertDialog onOpenChange={setUnbanDialogOpen} open={unbanDialogOpen}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle className="flex items-center gap-2">
							<Shield className="h-5 w-5" />
							Unban User
						</AlertDialogTitle>
						<AlertDialogDescription>
							Are you sure you want to unban this user? They will be able to
							access the platform again.
						</AlertDialogDescription>
					</AlertDialogHeader>

					{selectedUser && (
						<div className="rounded-lg border bg-muted/50 p-3">
							<div className="flex items-center gap-3">
								<Avatar className="h-10 w-10">
									<AvatarImage src={selectedUser.image ?? undefined} />
									<AvatarFallback>
										{selectedUser.name?.slice(0, 2).toUpperCase() ?? "U"}
									</AvatarFallback>
								</Avatar>
								<div>
									<p className="font-medium text-sm">
										{selectedUser.name ?? "No name"}
									</p>
									<p className="text-muted-foreground text-xs">
										{selectedUser.email}
									</p>
									{selectedUser.banReason && (
										<p className="mt-1 text-muted-foreground text-xs">
											Previous reason: {selectedUser.banReason}
										</p>
									)}
								</div>
							</div>
						</div>
					)}

					<AlertDialogFooter>
						<AlertDialogCancel>Cancel</AlertDialogCancel>
						<AlertDialogAction
							disabled={unbanMutation.isPending}
							onClick={handleUnbanConfirm}
						>
							{unbanMutation.isPending ? "Unbanning..." : "Unban User"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
