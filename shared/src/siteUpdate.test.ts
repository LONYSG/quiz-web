import { describe, expect, it } from 'vitest';
import { siteUpdateAt, updateBand, updateClock, updateToast } from './adminRules.js';

const at = Date.parse('2026-12-24T05:00:00+09:00');
describe('★ R175 새벽 업데이트 공지', () => {
  it('시각은 예약값에서', () => {
    expect(updateClock(at)).toBe('오전 5시');
    expect(updateClock(at + 20 * 60_000)).toBe('오전 5시 20분');
    expect(updateClock(at - 5 * 3600_000)).toBe('오전 12시');
    expect(updateClock(at + 8 * 3600_000)).toBe('오후 1시');
  });
  it('띠는 휴대폰 한 줄(33자 안) · 가운뎃점 없음', () => {
    for (const w of ['room', 'solo', 'home'] as const) {
      expect([...updateBand(at, w)].length).toBeLessThanOrEqual(33);
      expect(updateBand(at, w) + updateToast(at, w, 10)).not.toContain('·');
    }
    expect(updateToast(at, 'room', 10)).toBe('10분 뒤 업데이트해요. 방이 닫히고 진행 중인 게임도 끝나요.');
    expect(updateToast(at, 'room', null)).toBe('오전 5시에 업데이트해요. 방이 닫히고 진행 중인 게임도 끝나요.');
  });
  it('말이 안 되는 시각은 공지하지 않음(지난 것 · 먼 것 · 숫자 아님)', () => {
    expect(siteUpdateAt(at, at - 3600_000)).toBe(at);
    expect(siteUpdateAt(at, at + 60_000)).toBe(at);
    expect(siteUpdateAt(at, at + 6 * 60_000)).toBe(null);
    expect(siteUpdateAt(at, at - 4 * 3600_000)).toBe(null);
    expect(siteUpdateAt('5', at)).toBe(null);
    expect(siteUpdateAt(null, at)).toBe(null);
  });
});
