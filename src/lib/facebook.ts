/**
 * What NexCore posts on Facebook, shown on /events. Whatever goes out through
 * Metricool or Facebook itself appears here on its own. Read only: the page
 * token lives in FACEBOOK_PAGE_TOKEN, and with no token the section is hidden.
 */
const PAGE = '1052068494664418';

export interface Photo { src: string; width: number; height: number }
export interface FbComment { who: string; text: string }
export interface FbPost { id: string; text: string; day: string; link: string; photos: Photo[]; video: boolean; likes: number; talk: number; comments: FbComment[] }

interface Image { src?: string; width?: number; height?: number }
interface Raw {
  id: string; message?: string; created_time: string; permalink_url?: string;
  attachments?: { data?: { media_type?: string; media?: { image?: Image }; subattachments?: { data?: { media?: { image?: Image } }[] } }[] };
  reactions?: { summary?: { total_count?: number } };
  comments?: { summary?: { total_count?: number }; data?: { message?: string; is_hidden?: boolean; from?: { name?: string } }[] };
}

const FIELDS = 'message,created_time,permalink_url,attachments{media_type,media,subattachments.limit(12){media}},reactions.limit(0).summary(true),comments.limit(8).order(reverse_chronological).summary(true){message,is_hidden,from{name}}';

/** Only pictures Facebook itself serves: next/image refuses any other address and would break the page. */
const photo = (i?: Image): Photo[] => {
  try {
    return i?.src && new URL(i.src).protocol === 'https:' && new URL(i.src).hostname.endsWith('.fbcdn.net') ? [{ src: i.src, width: i.width || 1200, height: i.height || 900 }] : [];
  } catch { return []; }
};

function tidy(r: Raw): FbPost {
  const a = r.attachments?.data?.[0];
  const many = (a?.subattachments?.data ?? []).flatMap((s) => photo(s.media?.image));
  return {
    id: r.id,
    text: (r.message ?? '').trim(),
    day: new Date(r.created_time).toLocaleDateString('en-US', { timeZone: 'America/Chicago', month: 'long', day: 'numeric', year: 'numeric' }),
    link: r.permalink_url?.startsWith('https://www.facebook.com/') ? r.permalink_url : 'https://www.facebook.com/follownexcore',
    photos: many.length ? many : photo(a?.media?.image),
    video: (a?.media_type ?? '').startsWith('video'),
    likes: r.reactions?.summary?.total_count ?? 0,
    talk: r.comments?.summary?.total_count ?? 0,
    // Hide a comment on Facebook and it leaves the site too.
    comments: (r.comments?.data ?? []).filter((c) => !c.is_hidden && c.message?.trim()).slice(0, 3).map((c) => ({ who: c.from?.name ?? 'Someone on Facebook', text: c.message!.trim() })),
  };
}

export async function getFacebook(): Promise<FbPost[]> {
  const token = process.env.FACEBOOK_PAGE_TOKEN?.trim();
  if (!token) return [];
  try {
    const url = `${process.env.FACEBOOK_API ?? 'https://graph.facebook.com'}/${PAGE}/posts?limit=40&fields=${encodeURIComponent(FIELDS)}`;
    const res = await fetch(url, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000), next: { revalidate: 900 } });
    if (!res.ok) throw new Error(`Facebook said ${res.status}`);
    const { data } = (await res.json()) as { data?: Raw[] };
    return (data ?? []).map(tidy).filter((p) => p.text || p.photos.length);
  } catch (e) {
    console.error('facebook', e instanceof Error ? e.message : e);
    return [];
  }
}
