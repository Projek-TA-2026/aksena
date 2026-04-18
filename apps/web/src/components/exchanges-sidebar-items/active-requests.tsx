"use client";

import { useAtom } from "jotai";
import { Send, Zap } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { rightSidebarCollapsedAtom } from "@/store/sidebar-store";

interface ExchangeRequest {
	id: string;
	requester: {
		id: string;
		name: string;
		image: string | null;
	};
	exchange: {
		id: string;
		title: string;
		books: Array<{ title: string; author: string | null }>;
		owner: {
			id: string;
			name: string;
			image: string | null;
		};
	};
	status: string;
	createdAt: Date;
}

interface ActiveRequestsProps {
	requests: ExchangeRequest[];
}

export function ActiveRequests({ requests }: ActiveRequestsProps) {
	const [isCollapsed] = useAtom(rightSidebarCollapsedAtom);

	if (requests.length === 0) {
		return null;
	}

	return (
		<section className="w-full">
			<div
				className={cn(
					"mb-4 flex items-center justify-between",
					isCollapsed && "mb-2 justify-center"
				)}
			>
				<h3
					className={cn(
						"flex items-center gap-2 font-extrabold transition-all",
						isCollapsed ? "hidden scale-0" : "block scale-100"
					)}
				>
					<Zap className="h-4 w-4 text-primary" />
					Active Requests
				</h3>
				<span
					className={cn(
						"rounded-lg border-2 border-primary bg-primary px-2 py-0.5 font-bold text-[10px] text-primary-foreground shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]",
						isCollapsed &&
							"absolute top-4 right-2 h-5 w-5 bg-transparent p-0 text-primary"
					)}
				>
					{isCollapsed ? requests.length : `${requests.length} New`}
				</span>
			</div>

			<div className="space-y-3">
				{requests.slice(0, 3).map((request) => {
					const bookTitle =
						request.exchange.books[0]?.title ?? request.exchange.title;
					const fallback =
						request.requester.name?.slice(0, 2).toUpperCase() ?? "??";

					return (
						<div
							className={cn(
								"rounded-xl border-2 border-border bg-card p-4 shadow-[3px_3px_0px_0px_rgba(0,0,0,0.1)] transition-all hover:-translate-y-0.5 hover:shadow-[4px_4px_0px_0px_rgba(0,0,0,0.15)]",
								isCollapsed &&
									"flex flex-col items-center border-none p-0 shadow-none hover:bg-accent"
							)}
							key={request.id}
						>
							{isCollapsed ? (
								<div className="relative p-2">
									<Avatar className="h-10 w-10 border-2 border-border shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]">
										<AvatarImage src={request.requester.image ?? undefined} />
										<AvatarFallback className="font-bold">
											{fallback}
										</AvatarFallback>
									</Avatar>
									<div className="absolute top-1 right-1 h-3 w-3 rounded-full border-2 border-background bg-primary shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]" />
								</div>
							) : (
								<>
									<div className="mb-3 flex items-start gap-3">
										<Avatar className="h-10 w-10 shrink-0 border-2 border-border shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]">
											<AvatarImage src={request.requester.image ?? undefined} />
											<AvatarFallback className="font-bold">
												{fallback}
											</AvatarFallback>
										</Avatar>
										<div className="min-w-0 flex-1">
											<div className="flex items-center justify-between">
												<h4 className="truncate font-extrabold text-sm">
													{request.requester.name}
												</h4>
											</div>
											<div className="flex items-center gap-1 font-medium text-muted-foreground text-xs">
												<Send className="h-3 w-3 rotate-45" />
												Request
											</div>
										</div>
									</div>

									<div className="mb-3 rounded-lg border-2 border-border border-dashed bg-muted/50 p-3">
										<p className="font-medium text-muted-foreground text-xs">
											Requested:
										</p>
										<p className="line-clamp-1 font-bold text-sm">
											{bookTitle}
										</p>
									</div>

									<div className="grid grid-cols-2 gap-2">
										<Button
											className="h-8 rounded-lg border-2 border-border font-bold text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]"
											variant="default"
										>
											Accept
										</Button>
										<Button
											className="h-8 rounded-lg border-2 border-border font-bold text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]"
											variant="outline"
										>
											Decline
										</Button>
									</div>
								</>
							)}
						</div>
					);
				})}
			</div>
		</section>
	);
}
