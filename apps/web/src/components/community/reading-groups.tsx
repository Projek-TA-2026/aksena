"use client";

import { BookOpen, Telescope, Users } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface ReadingGroup {
	id: string;
	name: string;
	description: string | null;
	book: {
		id: string;
		title: string;
		coverUrl: string | null;
		authors: string[];
	};
	_count: {
		members: number;
	};
}

export function ReadingGroups({ groups }: { groups?: ReadingGroup[] }) {
	return (
		<section>
			<div className="mb-4 flex items-center justify-between">
				<h2 className="flex items-center gap-2 font-extrabold text-lg">
					<Telescope className="h-5 w-5 text-secondary" />
					Reading Groups
				</h2>
				<Link href="/community">
					<Button className="h-auto p-0 font-bold text-primary" variant="link">
						Browse all
					</Button>
				</Link>
			</div>

			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
				{groups?.map((group) => (
					<Link href={`/reading-groups/${group.id}`} key={group.id}>
						<Card className="cursor-pointer border-2 border-border bg-card shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md">
							<CardContent className="p-5">
								<div className="mb-4 flex items-start justify-between">
									<div className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-orange-500/20 bg-orange-500/10 text-orange-500 shadow-sm">
										<BookOpen className="h-6 w-6" />
									</div>
									<Badge
										className="rounded-md border-2 border-border font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]"
										variant="secondary"
									>
										Group
									</Badge>
								</div>

								<h3 className="mb-2 line-clamp-1 font-extrabold text-lg">
									{group.name}
								</h3>
								<p className="mb-4 line-clamp-2 min-h-[40px] font-medium text-muted-foreground text-sm">
									{group.description || `Reading ${group.book.title}...`}
								</p>

								<div className="flex items-center justify-between border-border/40 border-t-2 pt-3">
									<div className="flex items-center gap-1.5 font-bold text-muted-foreground text-xs">
										<Users className="h-4 w-4" />
										<span>{group._count.members} Members</span>
									</div>
									<span className="font-extrabold text-primary text-sm">
										View
									</span>
								</div>
							</CardContent>
						</Card>
					</Link>
				))}
			</div>
		</section>
	);
}
