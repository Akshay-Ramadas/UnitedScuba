/* Title and search/share description for each fixed page.
   One plain file used by BOTH the website (client/src/pages/*) and the server, which writes these
   into each page's raw HTML so Google, WhatsApp and Facebook see them without running JavaScript.
   Keep descriptions to about 150 characters (Google cuts at ~160). */

export const DEFAULT_HOME_TITLE = 'United Scuba | Scuba Diving in the Andaman Islands';

export const PAGE_META = {
  '/about': {
    title: 'About Us | United Scuba',
    description:
      'Meet United Scuba, the Havelock Island dive centre set up in 2018. Safe, friendly scuba diving, snorkelling and PADI courses in the Andaman Islands.',
  },
  '/courses': {
    title: 'PADI Scuba Diving Courses | United Scuba',
    description:
      'PADI courses on Havelock Island with United Scuba: Discover Scuba, Open Water, Advanced, Rescue and Divemaster. See prices and enquire to book.',
  },
  '/scuba-diving': {
    title: 'Scuba Diving in Andaman | United Scuba',
    description:
      'Scuba diving in Havelock, Andaman: Discover Scuba for first-timers, shore and boat dives, fun dives and refreshers with United Scuba. Enquire to book.',
  },
  '/snorkelling': {
    title: 'Snorkelling in Andaman | United Scuba',
    description:
      'Shore and boat snorkelling in Havelock, Andaman with United Scuba. Snorkel kit and a guide, with a reef chosen for the day’s sea conditions.',
  },
  '/dive-sites': {
    title: 'Dive sites | United Scuba',
    description:
      'Explore dive sites off Havelock Island (Swaraj Dweep), from shallow beginner reefs to wall dives for certified divers, with United Scuba.',
  },
  '/gallery': {
    title: 'Gallery | United Scuba',
    description:
      'Photos from United Scuba: scuba diving, snorkelling and PADI training on Havelock Island, Andaman. See the reefs and marine life before you book.',
  },
  '/blog': {
    title: 'Scuba & Snorkelling Guides | United Scuba Blog',
    description: 'Beginner guides, PADI course explainers and Andaman diving tips.',
  },
  '/contact': {
    title: 'Contact United Scuba | Havelock Island Dive Centre',
    description:
      'Reach United Scuba at Sands Marina Resort, Havelock Island. Call, WhatsApp, email or send an enquiry to plan your Andaman diving trip.',
  },
  '/book-now': {
    title: 'Book Now | United Scuba',
    description:
      'Book scuba diving, snorkelling or a PADI course in Havelock with United Scuba. Send your dates and group size and we will confirm availability.',
  },
  '/privacy': {
    title: 'Privacy Policy | United Scuba',
    description: 'How United Scuba handles enquiry and booking information.',
  },
  '/terms': {
    title: 'Terms & Conditions | United Scuba',
    description: 'Participation, fitness and booking terms for United Scuba.',
  },
  '/cancellation': {
    title: 'Cancellation / Refund Policy | United Scuba',
    description:
      'United Scuba’s cancellation and refund policy for dives, snorkelling and courses in Havelock, including weather changes and rescheduling.',
  },
};

export const NOT_FOUND_META = {
  title: 'Page not found | United Scuba',
  description: 'This page does not exist.',
};
