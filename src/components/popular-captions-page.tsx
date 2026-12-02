import { fetchPopularCaptionsAction } from "@/app/actions/captions/fetch-popular-captions-action";
import { fetchRisingCaptionsAction } from "@/app/actions/captions/fetch-rising-captions-action";
import { fetchUserCaptionVotesAction } from "@/app/actions/captions";
import { checkAuthStatusAction } from "@/app/actions/auth/check-auth-status";
import PopularCaptionsPageClient from "@/components/popular-captions-page-client";

type PopularCaptionsFilter = "rising" | "all" | "year" | "past30" | "week";

type PopularCaption = {
  id: string;
  content: string;
  image_url: string;
  like_count: number;
  is_common_use: boolean;
  created_at: string;
  gained?: number;
};

interface PopularCaptionsPageProps {
  initialFilter?: PopularCaptionsFilter;
  risingHref?: string;
  pastWeekHref?: string;
  pastMonthHref?: string;
  pastYearHref?: string;
  allTimeHref?: string;
}

export default async function PopularCaptionsPage({
  initialFilter = "week",
  risingHref,
  pastWeekHref,
  pastMonthHref,
  pastYearHref,
  allTimeHref,
}: PopularCaptionsPageProps) {
  const captions: PopularCaption[] =
    initialFilter === "rising"
      ? await fetchRisingCaptionsAction(100)
      : await fetchPopularCaptionsAction(100, initialFilter);
  const auth = await checkAuthStatusAction();
  const isAuthenticated = auth.isAuthenticated && !auth.isAnonymous;

  let initialUserVotes: Record<string, 1 | -1 | null> = {};
  if (isAuthenticated && captions.length > 0) {
    const captionIds = captions.map((caption) => caption.id);
    initialUserVotes = await fetchUserCaptionVotesAction(captionIds);
  }

  return (
    <PopularCaptionsPageClient
      initialFilter={initialFilter}
      risingHref={risingHref}
      pastWeekHref={pastWeekHref}
      pastMonthHref={pastMonthHref}
      pastYearHref={pastYearHref}
      allTimeHref={allTimeHref}
      initialCaptions={captions}
      initialUserVotes={initialUserVotes}
      initialIsAuthenticated={isAuthenticated}
    />
  );
}
