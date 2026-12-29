import { generateCustomerCode, generateProjectCode, getOwnerInitials, shortUuid } from './project-code';

describe('customer & project code helpers', () => {
  describe('getOwnerInitials', () => {
    it('returns XX for empty, null, or whitespace-only names', () => {
      expect(getOwnerInitials('')).toBe('XX');
      expect(getOwnerInitials('   ')).toBe('XX');
      expect(getOwnerInitials(null)).toBe('XX');
      expect(getOwnerInitials(undefined)).toBe('XX');
    });

    it('takes first 2 letters uppercased for a single word', () => {
      expect(getOwnerInitials('Mohnish')).toBe('MO');
      expect(getOwnerInitials('  ramli  ')).toBe('RA');
    });

    it('takes first letter of first word and first letter of last word for 2+ words', () => {
      expect(getOwnerInitials('Ilman Ball')).toBe('IB');
      expect(getOwnerInitials('Mohnish Bin Aiman')).toBe('MA');
    });
  });

  describe('shortUuid', () => {
    it('generates uppercase hex strings of the requested length', () => {
      expect(shortUuid()).toMatch(/^[0-9A-F]{6}$/);
      expect(shortUuid(4)).toMatch(/^[0-9A-F]{4}$/);
      expect(shortUuid(8)).toMatch(/^[0-9A-F]{8}$/);
    });
  });

  describe('generateCustomerCode', () => {
    it('formats as <INITIALS>-<6-HEX>', () => {
      expect(generateCustomerCode('Ilman Ball')).toMatch(/^IB-[0-9A-F]{6}$/);
      expect(generateCustomerCode('')).toMatch(/^XX-[0-9A-F]{6}$/);
    });
  });

  describe('generateProjectCode', () => {
    it('correlates with customer code as <CUSTOMER_CODE>-<4-HEX>', () => {
      expect(generateProjectCode('IB-9F4A2C', 'Ilman Ball')).toMatch(/^IB-9F4A2C-[0-9A-F]{4}$/);
    });

    it('falls back to <INITIALS>-<6-HEX> when customer code is missing', () => {
      expect(generateProjectCode(null, 'Ilman Ball')).toMatch(/^IB-[0-9A-F]{6}$/);
      expect(generateProjectCode('   ', 'Mohnish')).toMatch(/^MO-[0-9A-F]{6}$/);
    });
  });
});
