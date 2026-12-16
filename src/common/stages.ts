export const STAGE_PROGRESS = {
  'Lead / Inquiry': 10,
  'Site Survey / Lux Simulation': 20,
  'Quotation Sent': 35,
  'Technical Eval / POC': 50,
  Negotiation: 65,
  'Closed Won (PO Received)': 75,
  'Delivery & Installation': 85,
  'Testing & Commissioning (T&C)': 95,
  Completed: 100,
  'Closed Lost': 0,
} as const;

export type Stage = keyof typeof STAGE_PROGRESS;
export const STAGES = Object.keys(STAGE_PROGRESS) as Stage[];

/** Stages counted as won revenue. */
export const WON_STAGES: Stage[] = [
  'Closed Won (PO Received)',
  'Delivery & Installation',
  'Testing & Commissioning (T&C)',
  'Completed',
];

/** Stages counted as open pipeline (not won, not lost). */
export const PIPELINE_STAGES: Stage[] = STAGES.filter((s) => !WON_STAGES.includes(s) && s !== 'Closed Lost');
