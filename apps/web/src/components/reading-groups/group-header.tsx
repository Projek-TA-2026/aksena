import { ArrowLeft, BookOpen, Calendar, Clock, Users } from "lucide-react";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { GroupData } from "./group-content.types";
import { formatDate, getDaysRemaining } from "./group-content.utils";

const getStatusBadge = (status: string) => {
	if (status === "ACTIVE") {
		return <Badge className="bg-green-500/10 text-green-400">Aktif</Badge>;
	}

	if (status === "COMPLETED") {
		return <Badge className="bg-blue-500/10 text-blue-400">Selesai</Badge>;
	}

	if (status === "CANCELLED") {
		return <Badge className="bg-red-500/10 text-red-400">Dibatalkan</Badge>;
	}

	return <Badge>{status}</Badge>;
};

interface GroupHeaderProps {
	group: GroupData;
	onBack: () => void;
}

export function GroupHeader({ group, onBack }: GroupHeaderProps) {
	const daysRemaining = getDaysRemaining(group.endDate);

	return (
		<div className="space-y-6">
			<Button
				className="gap-2 text-muted-foreground hover:text-foreground"
				onClick={onBack}
				variant="ghost"
			>
				<ArrowLeft className="h-4 w-4" />
				Kembali
			</Button>

			<div className="flex flex-col gap-6 md:flex-row">
				<div className="relative aspect-[2/3] w-full shrink-0 overflow-hidden rounded-lg bg-muted md:w-40">
					{group.book.coverUrl ? (
						<Image
							alt={group.book.title}
							className="object-cover"
							fill
							src={group.book.coverUrl}
						/>
					) : (
						<div className="flex h-full w-full items-center justify-center">
							<BookOpen className="h-12 w-12 text-muted-foreground" />
						</div>
					)}
				</div>

				<div className="flex-1 space-y-4">
					<div className="flex flex-wrap items-start gap-3">
						{getStatusBadge(group.status)}
						{daysRemaining !== null && daysRemaining > 0 && (
							<Badge
								className="bg-orange-500/10 text-orange-400"
								variant="outline"
							>
								<Clock className="mr-1 h-3 w-3" />
								{daysRemaining} hari tersisa
							</Badge>
						)}
					</div>

					<div>
						<h1 className="font-bold text-2xl tracking-tight md:text-3xl">
							{group.name}
						</h1>
						<p className="mt-1 text-muted-foreground">
							{group.book.title} • {group.book.authors.join(", ")}
						</p>
					</div>

					{group.description && (
						<p className="max-w-2xl text-muted-foreground">
							{group.description}
						</p>
					)}

					<div className="flex flex-wrap gap-6 text-muted-foreground text-sm">
						<div className="flex items-center gap-2">
							<Users className="h-4 w-4" />
							<span>{group._count.members} anggota</span>
						</div>
						<div className="flex items-center gap-2">
							<Calendar className="h-4 w-4" />
							<span>Mulai {formatDate(group.startDate)}</span>
						</div>
						{group.endDate && (
							<div className="flex items-center gap-2">
								<Calendar className="h-4 w-4" />
								<span>Selesai {formatDate(group.endDate)}</span>
							</div>
						)}
					</div>
				</div>
			</div>
		</div>
	);
}
