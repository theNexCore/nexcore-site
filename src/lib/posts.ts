import 'server-only';
import { sql } from './staff/db';

export interface Post { id: number; kind: 'win' | 'event'; title: string; body: string; photo: string | null; place: string; link: string; status: 'new' | 'shown' | 'no'; who: string; company: string; day: string; time: string; starts: Date | null }

const COLS = `p.id, p.kind, p.title, p.body, p.photo, p.place, p.link, p.status, p.starts, m.name AS who, m.company,
  to_char(coalesce(p.starts, p.created_at) AT TIME ZONE 'America/Chicago', 'FMDay, FMMonth FMDD') AS day,
  concat_ws(' to ', to_char(p.starts AT TIME ZONE 'America/Chicago', 'FMHH12:MI AM'), to_char(p.ends AT TIME ZONE 'America/Chicago', 'FMHH12:MI AM')) AS time`;
const run = (where: string, ...v: unknown[]) => {
  // The column list is fixed text from this file; only `v` ever comes from people.
  const parts = where.split('?');
  parts[0] = `SELECT ${COLS} FROM member_posts p JOIN member_accounts m ON m.id = p.member_id WHERE ${parts[0]}`;
  return sql<Post>(Object.assign(parts, { raw: parts }) as unknown as TemplateStringsArray, ...v);
};

export const shownWins = (limit: number) => run(`p.kind = 'win' AND p.status = 'shown' ORDER BY p.created_at DESC LIMIT ?`, limit);
export const shownEvents = () => run(`p.kind = 'event' AND p.status = 'shown' AND coalesce(p.ends, p.starts + interval '3 hours') > now() ORDER BY p.starts`);
export const myPosts = (member: number) => run(`p.member_id = ? AND p.created_at > now() - interval '90 days' ORDER BY p.created_at DESC`, member);
export const postsToReview = () => run(`p.status = 'new' ORDER BY p.created_at`);
export const postsDecided = () => run(`p.status <> 'new' ORDER BY p.created_at DESC LIMIT 60`);
