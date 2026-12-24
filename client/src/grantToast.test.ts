// ★ R177 — 제보 채택 토스트 글(문항 제보 = 질문 앞부분 · 전반 제보 = 질문 없음)
import { describe, expect, it, vi } from 'vitest';

vi.mock('./sound.js', () => ({ sfx: () => undefined })); // 소리 모듈은 window 를 읽는다
const { grantToastText } = await import('./GrantToast.js');

const g = (question: string | null) => ({ id: '1', amount: 5, reason: 'feedback_adopted' as const, question });
describe('제보 채택 토스트', () => {
  it('한 건', () => {
    expect(grantToastText([g('바다는 왜 짤까요?')])).toEqual({ title: '제보가 채택됐어요 +5P', detail: "'바다는 왜 짤까요?'" });
    expect(grantToastText([g(null)])).toEqual({ title: '제보가 채택됐어요 +5P', detail: '' });
  });
  it('여러 건', () => {
    expect(grantToastText([g(null), g('바다는 왜 짤까요?')])).toEqual({ title: '제보 2건이 채택됐어요 +10P', detail: "'바다는 왜 짤까요?' 외 — 고마워요!" });
    expect(grantToastText([g(null), g(null)])!.detail).toBe('고마워요!');
  });
});
