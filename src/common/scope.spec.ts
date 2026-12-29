import { ownerScope } from './scope';
import { PIPELINE_STAGES, STAGE_PROGRESS, STAGES, WON_STAGES } from './stages';

describe('ownerScope', () => {
  it('locks BD users to their own id even if another owner is requested', () => {
    expect(ownerScope({ id: 5, role: 'BD' }, 9)).toBe(5);
  });
  it('lets SUPER_ADMIN filter optionally', () => {
    expect(ownerScope({ id: 1, role: 'SUPER_ADMIN' }, 9)).toBe(9);
    expect(ownerScope({ id: 1, role: 'SUPER_ADMIN' })).toBeUndefined();
  });
});

describe('stages', () => {
  it('maps every stage to a progress value', () => {
    expect(STAGES).toHaveLength(10);
    expect(STAGE_PROGRESS['Unsuccessful']).toBe(0);
    expect(STAGE_PROGRESS['Delivery & Installation / Testing (T&C)']).toBe(100);
  });
  it('keeps won and pipeline stages disjoint', () => {
    expect(PIPELINE_STAGES.filter((s) => WON_STAGES.includes(s))).toEqual([]);
  });
});
