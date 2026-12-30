/**
 * Bringing on a new member.
 *
 * QUESTIONS and STEPS come from the "Member Onboarding" project in Asana. The
 * ones marked `added` are new. To change what's asked, change this file.
 */

export interface Question {
  id: string;
  ask: string;
  type?: 'text' | 'long' | 'date' | 'tel' | 'url' | 'yesno' | 'choice';
  options?: string[];
  help?: string;
  /** Asked for again each time they sign in until it's there. */
  need?: string;
  added?: boolean;
}

export interface Group { title: string; note?: string; private?: boolean; questions: Question[] }

export const GROUPS: Group[] = [
  {
    title: 'You and your business',
    questions: [
      { id: 'phone', ask: 'Phone number', type: 'tel', need: 'your phone number' },
      { id: 'contactBy', ask: 'Best way to reach you', type: 'choice', options: ['Text', 'Call', 'Email'], added: true },
      { id: 'title', ask: 'Your title', added: true },
      { id: 'website', ask: 'Business website', type: 'url', added: true },
      { id: 'about', ask: 'What does your business do, in a sentence or two?', type: 'long', need: 'what your business does', added: true },
      { id: 'customer', ask: 'Who’s a great customer for you?', type: 'long', help: 'So other members know who to send your way.', added: true },
      { id: 'leads', ask: 'Would you like to be contacted by the public?', type: 'choice', options: ['Yes, send me leads', 'Yes, but check with me first', 'No'], help: 'When someone asks us for what you do, we can send them to you.', need: 'whether you want leads', added: true },
      { id: 'started', ask: 'When did you start your business?', help: 'The year is fine. We like to celebrate.', added: true },
      { id: 'why', ask: 'Why do you do what you do?', type: 'long' },
      { id: 'hope', ask: 'The most important thing you hope to get from your NexCore experience', type: 'long' },
      { id: 'heard', ask: 'How did you hear about us?' },
    ],
  },
  {
    title: 'Your socials',
    note: 'Paste the link to each one you’re on. We’ll follow you and tag you.',
    questions: [
      { id: 'facebook', ask: 'Facebook', type: 'url' },
      { id: 'facebookPage', ask: 'Facebook business page', type: 'url' },
      { id: 'instagram', ask: 'Instagram', type: 'url' },
      { id: 'linkedin', ask: 'LinkedIn', type: 'url' },
      { id: 'linkedinPage', ask: 'LinkedIn business page', type: 'url' },
      { id: 'youtube', ask: 'YouTube', type: 'url' },
      { id: 'tiktok', ask: 'TikTok', type: 'url' },
      { id: 'x', ask: 'X', type: 'url' },
    ],
  },
  {
    title: 'What you’re into',
    questions: [
      { id: 'interests', ask: 'What are you into?', type: 'long', help: 'Comic books, a band, fishing, anything. Put a comma between each one.', need: 'what you’re into' },
      { id: 'fun', ask: 'What do you like to do for fun?' },
      { id: 'music', ask: 'Favorite type of music' },
      { id: 'teams', ask: 'Favorite sports team or teams' },
      { id: 'food', ask: 'Favorite food or snack' },
      { id: 'color', ask: 'Favorite color or colors' },
      { id: 'from', ask: 'Where are you originally from?' },
      { id: 'fact', ask: 'Tell us a little-known fact about you' },
      { id: 'talent', ask: 'Any special talent we should know about?' },
      { id: 'teach', ask: 'Is there something you’d teach or speak about here?', added: true },
      { id: 'events', ask: 'What types of events would you like to see us host?' },
    ],
  },
  {
    title: 'In case of emergency',
    note: 'Only you and NexCore staff can see this part.',
    private: true,
    questions: [
      { id: 'emergencyName', ask: 'Emergency contact name', need: 'an emergency contact' },
      { id: 'emergencyRelation', ask: 'How do they know you?', help: 'Spouse, parent, friend.', added: true },
      { id: 'emergencyPhone', ask: 'Emergency contact phone', type: 'tel', need: 'your emergency contact’s phone number' },
      { id: 'allergies', ask: 'Any food allergies?', help: 'Write None if you don’t have any.', need: 'any food allergies' },
      { id: 'medical', ask: 'Anything we should know in a medical emergency?', type: 'long', help: 'Only if you want to share it.', added: true },
      { id: 'access', ask: 'Anything that would make the building easier for you to use?', type: 'long', added: true },
      { id: 'birthday', ask: 'Birthday', help: 'Month and day is fine.' },
    ],
  },
  {
    title: 'Setup',
    questions: [
      { id: 'phoneType', ask: 'Android or iPhone?', type: 'choice', options: ['iPhone', 'Android'] },
      { id: 'computer', ask: 'Mac or PC?', type: 'choice', options: ['Mac', 'PC', 'Other'], help: 'So we have the right printer setup ready.' },
      { id: 'googleVerify', ask: 'Would you like us to Google verify your address for you?', type: 'choice', options: ['Yes', 'No', 'Maybe, check back with me'] },
      { id: 'landline', ask: 'Would you like a unique business phone number that forwards to your cell?', type: 'choice', options: ['Yes', 'No', 'Maybe, check back with me'] },
      { id: 'ribbonCutting', ask: 'Are we doing a ribbon cutting?', type: 'choice', options: ['Yes', 'No', 'Maybe, check back with me'], help: 'We’ll make it a celebration and let people know you’re here.', added: true },
      { id: 'ribbonDate', ask: 'If so, what dates work for the ribbon cutting?', help: 'Give us two or three if you can.', added: true },
      { id: 'directoryOk', ask: 'Can we list you in the member directory?', type: 'yesno', added: true },
      { id: 'photoOk', ask: 'Photos happen here. You may end up in pictures from events and around the building, and they can go on our website and socials. If that’s not for you, this isn’t your place.', type: 'choice', options: ['I understand'], added: true },
      { id: 'car', ask: 'Car make, color and plate', help: 'So we can find you if your lights are on.', added: true },
      { id: 'shirt', ask: 'T-shirt size', type: 'choice', options: ['S', 'M', 'L', 'XL', '2XL', '3XL'], added: true },
    ],
  },
];

/** Someone with building access who isn't a member only gives us what we'd need in an emergency. */
export const groupsFor = (plan: string): Group[] => plan !== 'access' ? GROUPS : [
  { title: 'You', questions: GROUPS.flatMap((g) => g.questions).filter((q) => q.id === 'phone' || q.id === 'car') },
  ...GROUPS.filter((g) => g.private),
];

export const STEPS: { title: string; steps: { id: string; label: string; added?: boolean }[] }[] = [
  {
    title: 'Before they come in',
    steps: [
      { id: 'drive', label: 'Create their Drive folder' },
      { id: 'date', label: 'Confirm the onboarding date and time on the Calendar in the back office, and email them that it takes about an hour and you’ll take their picture' },
      { id: 'square', label: 'Confirm their Square payment went through' },
      { id: 'type', label: 'Set their membership type' },
      { id: 'suite', label: 'Assign a suite number from the address directory' },
      { id: 'login', label: 'Create their login and send them the link', added: true },
    ],
  },
  {
    title: 'The onboarding meeting',
    steps: [
      { id: 'picture', label: 'Take their picture by the Energy Core or the NexCore sign, their choice (50M, 3:4)' },
      { id: 'questions', label: 'Go through the questions below together' },
      { id: 'logo', label: 'Get their business logo', added: true },
      { id: 'verkada', label: 'Set them up in Verkada' },
      { id: 'wifi', label: 'Connect their laptop and phone to the Wi-Fi' },
      { id: 'agreement', label: 'Sign the member agreement' },
      { id: 'printer', label: 'Set up printing on their computer', added: true },
      { id: 'protocols', label: 'Go over office protocols' },
      { id: 'door', label: 'If they have an office: add door access and set a 4 to 8 digit code' },
      { id: 'google', label: 'Explain the Google Home, hub and speakers' },
    ],
  },
];

/** Smallest picture we take, on its shorter and longer side. */
export const MIN_PHOTO = { short: 1200, long: 1600, say: '1,200 by 1,600 pixels' };
export const MIN_POST = { short: 600, long: 800, say: '600 by 800 pixels' };
export const MIN_LOGO = { short: 0, long: 1000, say: '1,000 pixels on its longest side' };
