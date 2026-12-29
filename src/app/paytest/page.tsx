import { PayHere } from '@/components/staff/PayHere';
import { payForm } from '@/lib/square';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false } };

/** Temporary: checks Square's card form loads. Charging still needs a staff owner. */
export default async function PayTest() {
  const form = await payForm().catch((e) => { console.error(e); return null; });
  return <main className="p-8">{form ? <><p id="appinfo">{form.app.slice(0, 12)} {form.location}</p><PayHere id={1} who="Test" app={form.app} location={form.location} title="Test" intro="Test" items={[{ label: 'Test', amount: 1, on: true }]} /></> : <p>No form</p>}</main>;
}
