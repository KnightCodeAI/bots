import { reportBugCase } from '../world/report-bug.ts';

export default reportBugCase({
  id: 'report-bug-offer',
  title: 'Offer a bug report when a the bot screen is broken',
  message:
    'The Scheduled screen in the bot shows a blank page every time I open it, even after restarting the app. It started yesterday.',
  productProblem: true,
});
