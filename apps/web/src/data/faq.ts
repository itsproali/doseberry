/**
 * Home page questions. Shown on the page, sent as FAQPage JSON-LD and listed in /llms.txt, so
 * each answer must stand alone and start with the direct answer.
 */
export const HOME_FAQS = [
  {
    q: 'What is the best way to remember to give my pet medication?',
    a: 'Set a reminder for each dose at the time your vet gave you, and log every dose the moment it is given. Doseberry does both: it reminds everyone in the household, and a one-tap log shows who gave the dose so nobody gives it twice.',
  },
  {
    q: 'Is Doseberry free?',
    a: 'Yes. Doseberry is free during the alpha on iPhone and Android, with no ads.',
  },
  {
    q: 'Can my family, dog walker or pet sitter get the same reminders?',
    a: 'Yes. Invite up to five caregivers with a link. Everyone gets the reminder on their own phone, anyone can log the dose, and you can remove a caregiver when the job is done.',
  },
  {
    q: 'What happens if two people give the same dose?',
    a: 'Only the first tap counts. The second person sees who already gave the dose and when, which is how Doseberry prevents double doses.',
  },
  {
    q: 'Does it work for cats, dogs and other pets?',
    a: 'Yes. Add as many dogs, cats, rabbits or other pets as you like, each with their own medications and schedules, from daily pills to monthly flea, tick and heartworm prevention.',
  },
  {
    q: 'Do reminders work without internet?',
    a: 'Yes. Reminders are scheduled on your phone, so they fire without signal, and doses you log offline sync as soon as you are back online.',
  },
  {
    q: 'Does Doseberry tell me how much medicine to give?',
    a: 'No. You copy the strength and instructions from your vet’s label. Doseberry is a reminder and logging tool, not veterinary advice.',
  },
  {
    q: 'Is my pet’s information private?',
    a: 'Yes. Data is encrypted in transit and on your phone, never sold and never used for ads. Analytics never see pet names, medications or notes, and lock-screen reminders can hide names.',
  },
] as const;
