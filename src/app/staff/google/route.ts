import { redirect } from 'next/navigation';
import { googleReady, googleStart } from '@/lib/staff/google';

export async function GET() {
  redirect(googleReady() ? await googleStart() : '/staff/login');
}
