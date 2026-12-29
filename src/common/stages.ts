export const STAGE_PROGRESS = {
  Introduction: 5,
  'Lead / Inquiry': 10,
  'Site Survey / Lux Simulation': 20,
  'Quotation Sent': 35,
  'Technical Eval / POC': 50,
  Negotiation: 65,
  'PO Received': 75,
  'Delivery & Installation / Testing (T&C)': 100,
  Unsuccessful: 0,
} as const;

export type Stage = keyof typeof STAGE_PROGRESS;
export const STAGES = Object.keys(STAGE_PROGRESS) as Stage[];

/** Stages counted as won revenue. */
export const WON_STAGES: Stage[] = [
  'PO Received',
  'Delivery & Installation / Testing (T&C)',
];

/** Stages counted as open pipeline (not won, not lost). */
export const PIPELINE_STAGES: Stage[] = STAGES.filter((s) => !WON_STAGES.includes(s) && s !== 'Unsuccessful');
