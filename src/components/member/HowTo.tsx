/** Answers members ask for again and again, kept in their back office. */
const FAQ: { q: string; a: string[] }[] = [
  {
    q: 'How do I use my door pass?',
    a: [
      'Open the email from Verkada and tap the link to accept your pass.',
      'Install the Verkada Pass app from the App Store or Google Play, and sign in with that same email.',
      'When it asks, allow Bluetooth, Location and notifications. On an iPhone, set Location to “While Using” or “Always”.',
      'At the front door, open Verkada Pass and tap Unlock next to the NexCore Front Entry Door.',
      'iPhones can fight it the first couple of times. Keep Bluetooth on, open the app before you reach the door, and ask us if it still won’t open.',
    ],
  },
  {
    q: 'How do I get into my office?',
    a: [
      'Press the Yale button on your office keypad, type your code, then press the check mark.',
      'Press the Yale button again to lock it when you leave.',
      'Your code is on your Membership page. Everyone gets their own code, so we can see who came and went.',
    ],
  },
  {
    q: 'How do I run the lights and music in my office?',
    a: [
      'Your office’s Google Home has its own name, shown on your Membership page.',
      'Always say that name, like “Hey Google, turn off the lights in Browning.”',
      '“Turn off all the lights” turns off the whole building, so don’t say that one.',
    ],
  },
];

export function HowTo() {
  return (
    <>
      <h2 className="mt-12 text-h2xs text-fg">How to</h2>
      <div className="mt-4 divide-y divide-line border-y border-line">
        {FAQ.map((f) => (
          <details key={f.q} className="py-2">
            <summary className="flex min-h-[56px] cursor-pointer items-center text-[20px] font-semibold text-fg">{f.q}</summary>
            <ol className="mb-4 ml-6 list-decimal space-y-2 text-[18px]">{f.a.map((x) => <li key={x}>{x}</li>)}</ol>
          </details>
        ))}
      </div>
      <p className="mt-4 text-[18px]">Still stuck? Call us at 314.433.9330.</p>
    </>
  );
}
