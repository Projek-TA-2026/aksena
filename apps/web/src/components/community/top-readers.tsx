"use client";

import { useAtom } from "jotai";
import { Trophy } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { rightSidebarCollapsedAtom } from "@/store/sidebar-store";

interface LeaderboardUser {
	id: string;
	name: string;
	image: string | null;
	_count: {
		userBooks: number;
	};
}

interface TopReadersProps {
	readers: LeaderboardUser[];
}

export function TopReaders({ readers }: TopReadersProps) {
	const [isCollapsed] = useAtom(rightSidebarCollapsedAtom);

	if (readers.length === 0) {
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
					<Trophy className="h-4 w-4 text-amber-500" />
					Top Readers
				</h3>
				<div
					className={cn(
						"flex items-center gap-1 font-bold text-[10px] text-muted-foreground uppercase tracking-wider",
						isCollapsed && "hidden"
					)}
				>
					This Week <span className="text-[8px]">▼</span>
				</div>
			</div>

			<div className="space-y-4">
				{readers.slice(0, 4).map((reader, index) => {
					const rank = index + 1;
					const books = reader._count.userBooks;

					return (
						<div
							className={cn(
								"flex items-center gap-3 rounded-xl border-2 border-transparent p-2 transition-colors hover:border-border hover:bg-muted/30",
								isCollapsed && "flex-col justify-center gap-1 p-1"
							)}
							key={reader.id}
						>
							<span
								className={cn(
									"w-4 text-center font-black text-sm",
									rank === 1 ? "text-amber-500" : "text-muted-foreground",
									isCollapsed && "text-xs"
								)}
							>
								{rank}
							</span>

							<div className="relative">
								<Avatar
									className={cn(
										"h-10 w-10 border-2",
										rank === 1
											? "border-amber-500 shadow-sm"
											: "border-border shadow-sm"
									)}
								>
									<AvatarImage
										alt={reader.name}
										src={reader.image ?? undefined}
									/>
									<AvatarFallback className="font-extrabold">
										{reader.name?.slice(0, 2).toUpperCase() ?? "??"}
									</AvatarFallback>
								</Avatar>
								{isCollapsed && rank === 1 && (
									<Trophy className="absolute -top-1.5 -right-1.5 h-4 w-4 fill-amber-500 text-amber-600 drop-shadow-sm" />
								)}
							</div>

							<div
								className={cn(
									"flex flex-1 items-center justify-between overflow-hidden transition-all",
									isCollapsed ? "hidden w-0" : "block w-auto"
								)}
							>
								<div className="flex flex-col">
									<span className="truncate font-extrabold text-sm">
										{reader.name}
									</span>
									<span className="font-semibold text-[10px] text-muted-foreground uppercase tracking-wider">
										{books} books read
									</span>
								</div>
								{rank === 1 && (
									<Trophy className="h-5 w-5 fill-amber-500 text-amber-600 drop-shadow-sm" />
								)}
							</div>
						</div>
					);
				})}
			</div>
		</section>
	);
}
