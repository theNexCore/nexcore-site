import type { EventRecord } from './events';

/** Starting points for a new event. Everything in them can be changed on the form. */
export const eventTemplates: { id: string; name: string; fill: Partial<EventRecord> & { from: string; to: string } }[] = [
  { id: 'blank', name: 'Blank', fill: { from: '18:00', to: '20:00', desc: '' } },
  {
    id: 'lunch', name: 'Networking lunch',
    fill: { from: '11:30', to: '13:00', summary: 'A free networking lunch at NexCore. Come share what you’re building.', desc: 'Come share what you’re building and meet people doing the same.\n\nEVENT DETAILS\n\nNo cost to attend.\n\nLOCATION\n\nNexCore\n11820 Tesson Ferry Road\nSt. Louis, MO 63128' },
  },
  {
    id: 'workshop', name: 'Workshop or class',
    fill: { from: '18:00', to: '20:00', doors: '5:30 PM', capacity: 30, desc: 'What you’ll work on:\n\n• \n• \n• \n\nWHO IT’S FOR\n\n\n\nWHAT TO BRING\n\n\n\nLOCATION\n\nNexCore\n11820 Tesson Ferry Road\nSt. Louis, MO 63128' },
  },
  {
    id: 'ribbon', name: 'Ribbon cutting or grand opening',
    fill: { from: '17:00', to: '18:00', summary: 'Come celebrate the opening with us. All are welcome.', desc: 'Come celebrate the opening of …\n\nABOUT THE BUSINESS\n\n\n\nAll are welcome.\n\nLOCATION\n\nNexCore\n11820 Tesson Ferry Road\nSt. Louis, MO 63128' },
  },
  {
    id: 'festival', name: 'Festival or community day',
    fill: { from: '09:00', to: '21:00', locationType: 'plaza', desc: 'A full day of food, music, shopping and community.\n\nLIVE MUSIC\n\n\n\nVENDORS\n\n\n\nFOOD & FAMILY\n\n\n\nADMISSION\n\nFree.\n\nLOCATION\n\nPlaza 21, in front of the NexCore building\n11820 Tesson Ferry Road\nSt. Louis, MO 63128' },
  },
];
