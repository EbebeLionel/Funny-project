"use server";

import { createClient } from "@/utils/supabase/server";

export type RisingCaption = {
  id: string;
  content: string;
  image_url: string;
  /** Current net score. */
  like_count: number;
  is_common_use: boolean;
  created_at: string;
  /** Net score gained from votes cast in the window. */
  gained: number;
};

/** Vote rows read per page, and the most pages read. */
const PAGE = 1000;
const MAX_PAGES = 10;

type ImageRelation = { url: string | null; is_common_use: boolean | null };
type CaptionRow = {
  id: string;
  content: string | null;
  like_count: number | null;
  created_datetime_utc: string;
  images: ImageRelation | ImageRelation[] | null;
};

const one = <T,>(value: T | T[] | null): T | null =>
  Array.isArray(value) ? (value[0] ?? null) : value;

/**
 * "Rising" on Top 100: public captions ranked by the score they gained from
 * votes cast in the last `days` days, regardless of when the caption was
 * created. A caption only needs to have gained score in the window, so new
 * captions voted up in Fresh can show here before they are high enough for
 * the All Time list.
 *
 * `like_count` is the sum of a caption's vote rows, so summing the rows
 * created in the window gives the gain. A vote changed in the window counts
 * as cast then.
 */
export const fetchRisingCaptionsAction = async (
  limit = 100,
  days = 7
): Promise<RisingCaption[]> => {
  const supabase = await createClient();
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  const gained = new Map<string, number>();
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const { data, error } = await supabase
      .from("caption_votes")
      .select("caption_id, vote_value")
      .gte("created_datetime_utc", since)
      .order("created_datetime_utc", { ascending: false })
      .range(page * PAGE, page * PAGE + PAGE - 1);

    if (error) {
      console.error("Error fetching recent votes for Rising:", error);
      throw new Error("Failed to fetch rising captions");
    }
    data?.forEach((v) => {
      if (v.caption_id) gained.set(v.caption_id, (gained.get(v.caption_id) ?? 0) + v.vote_value);
    });
    if (!data || data.length < PAGE) break;
  }

  // Only captions that went up, biggest gain first.
  const candidates = Array.from(gained.entries())
    .filter(([, gain]) => gain > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit * 2)
    .map(([id]) => id);
  if (candidates.length === 0) return [];

  const { data: captions, error } = await supabase
    .from("captions")
    .select(
      "id, content, like_count, created_datetime_utc, " +
        "images!inner ( url, is_common_use, is_public )"
    )
    .in("id", candidates)
    .eq("is_public", true)
    .eq("images.is_public", true);

  if (error) {
    console.error("Error fetching rising captions:", error);
    throw new Error("Failed to fetch rising captions");
  }

  return ((captions ?? []) as unknown as CaptionRow[])
    .filter((c) => one(c.images)?.url && c.content)
    .map((c) => ({
      id: c.id,
      content: c.content ?? "",
      image_url: one(c.images)?.url ?? "",
      like_count: c.like_count ?? 0,
      is_common_use: one(c.images)?.is_common_use ?? false,
      created_at: c.created_datetime_utc,
      gained: gained.get(c.id) ?? 0,
    }))
    .sort(
      (a, b) =>
        b.gained - a.gained ||
        b.like_count - a.like_count ||
        b.created_at.localeCompare(a.created_at)
    )
    .slice(0, limit);
};
