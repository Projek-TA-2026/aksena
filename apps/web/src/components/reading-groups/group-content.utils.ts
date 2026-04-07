import { orpc } from "@/utils/orpc";

export const formatDate = (date: Date | string): string => {
	const normalizedDate = new Date(date);

	return normalizedDate.toLocaleDateString("id-ID", {
		day: "numeric",
		month: "long",
		year: "numeric",
	});
};

export const formatRelativeDate = (date: Date | string): string => {
	const now = new Date();
	const normalizedDate = new Date(date);
	const diffMs = now.getTime() - normalizedDate.getTime();
	const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

	if (diffDays === 0) {
		return "Hari ini";
	}

	if (diffDays === 1) {
		return "Kemarin";
	}

	if (diffDays < 7) {
		return `${diffDays} hari lalu`;
	}

	if (diffDays < 30) {
		return `${Math.floor(diffDays / 7)} minggu lalu`;
	}

	return formatDate(date);
};

export const getDaysRemaining = (
	endDate: Date | string | null
): number | null => {
	if (!endDate) {
		return null;
	}

	const end = new Date(endDate);
	const now = new Date();
	const diffMs = end.getTime() - now.getTime();
	const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

	return diffDays > 0 ? diffDays : 0;
};

export const getInitials = (name?: string | null): string => {
	return name?.slice(0, 2).toUpperCase() ?? "??";
};

export const getReadingGroupQueryKey = (groupId: string) => {
	return orpc.community.getReadingGroupById.queryKey({
		input: { groupId },
	});
};
