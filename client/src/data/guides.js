export const guides = [
  {
    path: '/ai-tender-analysis',
    label: 'AI Tender Analysis Guide',
    summary: 'Learn how to review an RFP with AI, check extracted requirements against the original pages and flag gaps before making a bid decision.',
    steps: [
      ['Check the source files', 'Upload the tender in PDF or DOCX format. Check the page count and any warnings about scans. If a schedule is unreadable, obtain a searchable copy or review the original manually before relying on the extracted text.'],
      ['Ask a question you can verify', 'Try “What experience must the bidder demonstrate, and where is that stated?” Open the cited passage and check the dates, contract values and exceptions. Read any referenced annexure as well.'],
      ['Separate eligibility from scoring', 'A required licence can disqualify a bidder. Extra experience may only add evaluation points. Compare each extracted item with the evaluation section before treating it as mandatory.'],
      ['Record a bid decision', 'Compare the requirements with company records. For each uncertain item, write down the source page, missing evidence and clarification deadline. Review unresolved conditions with the bid lead before drafting.'],
    ],
    next: '/bid-management', link: 'Build a response checklist',
  },
  {
    path: '/bid-management',
    label: 'Bid Management Checklist for RFP Responses',
    summary: 'Use a practical checklist to link tender requirements to evidence, review commercial assumptions and check the approved proposal before submission.',
    steps: [
      ['Map each requirement to proof', 'For each mandatory clause, record the reference, response, supporting document and reviewer. For example, a request for two similar projects needs two qualifying references with dates and scope. A company overview alone may leave a gap.'],
      ['Review the draft against that list', 'Use BidQuiver to draft the response, then compare each claim with the underlying company evidence. Ask a subject specialist to confirm delivery dates and exceptions before approval.'],
      ['Reconcile the commercial offer', 'Check quantities, unit rates, taxes and exclusions against the buyer’s schedule. Compare the financial total with the proposal narrative and confirm that both use the same currency and contract term.'],
      ['Check the final export', 'Open the approved file and check the version, required signatures, attachments and file names. Confirm the buyer’s deadline and time zone. Submit through the buyer’s specified channel and retain the receipt.'],
    ],
    next: '/ai-tender-analysis', link: 'Review tender requirements with AI',
  },
  {
    path: '/support',
    label: 'Account, document and billing help',
    summary: 'Start with the issue below. If it continues, contact your workspace administrator with the time of the error and the step that failed.',
    steps: [
      ['I cannot sign in', 'Check that you are using your registered email address. Use the password help link below for recovery instructions. Never send a password or a one-time code to another person.'],
      ['A tender page is missing', 'Open the original PDF or DOCX and check that the affected page contains selectable text. Check the processing warnings for scanned pages. Review the original clause before using a generated answer.'],
      ['Checkout closed before confirmation', 'Check the current plan on the pricing page before trying again. If you see a charge without an active plan, contact your administrator privately. Share the approximate time and plan name. Keep card details, payment codes and tender files private.'],
    ],
    next: '/forgot-password', link: 'Get password help',
  },
];
