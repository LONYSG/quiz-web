// =============================================================================
// ★★★ 확인 팝업 (R041 — 나가기 · 강제 종료 · 방장 넘기기 · 강퇴/차단)
//
// ★ 건우: "지금 화면에 요소를 추가하는 식으로 하지 말고 **팝업**으로. 문구 세로 정렬이 아래로 치우쳐 가독성이 나쁘다."
//   → 화면 가운데(PC · 모바일) · 뒤를 흐리게 · 제목 한 줄 + (필요하면) 짧은 설명 · 위아래 가운데.
// ★ 키보드 (R038 그대로): 방향키로 버튼 사이 이동(data-arrow-nav) · Enter 확정(첫 버튼에 autoFocus) · Esc 닫기.
// ★ 뒤(흐린 바탕)를 누르면 닫힌다.
// ★ 열고 닫기는 popup.ts 저장소 — 한 번에 하나.
// =============================================================================

import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Sheet from './Sheet.js';
import { returnFocusToChat } from './chatFocus.js';

/**
 * ★★★ R146 B — 묻는 창 [하는 일] 단추 색은 둘뿐(찬종 12-08 · docs/27 §1 · R043 A-10 의 세 색을 바꿈)
 *   danger = 빨강 · 잃는 것이 있는 일 (로그아웃 · 차단 · 게임 끝내기 · 내보내기 · 방 나가기 · 캐치 포기 · 친구 지우기 · 사진 지우기 · 혼자 하기 그만/다시하기)
 *   calm   = 보라(기본 강조) · 그 밖 (방장 넘기기 · 문제 넘기기 · 다른 제시어 · 확인 · 방 옮기기)
 *   취소   = 기본 버튼
 *   (옛 warn = 갈색 주황은 묻는 창에서 없앴다 — 경고 주황 토큰은 묻는 창 밖 · 방장 · 경험 딱지 · 경고 글에만)
 */
export type ConfirmTone = 'danger' | 'calm';

export interface ConfirmAction {
  label: string;
  tone?: ConfirmTone;
  /** 옛 이름 — tone 'danger' 와 같다 */
  danger?: boolean;
  /** ★★★ R147 2부 — 누를 수 없음(관리 페이지: 글을 쳐야 눌리는 단추) · 게임 창은 쓰지 않는다 */
  disabled?: boolean;
  onClick: () => void;
}

interface Props {
  title: ReactNode;
  note?: ReactNode;
  /** 앞에서부터 — 첫 버튼에 포커스(Enter 로 확정) */
  actions: ConfirmAction[];
  onCancel: () => void;
  /** 검사용 이름 */
  kind?: string;
  /**
   * ★★ R127 — 메뉴에서 넘어오는 확인(로그아웃 · 나가기): popup.ts 창 id — 메뉴 창과 같은 자리 · 같은 틀([← 뒤로] · ✕).
   *   없으면 옛 그대로(화면 가운데 — 강퇴 · 방장 넘기기 같은 판 안의 결정).
   */
  sheet?: string;
  /** ★★★ R162 — [취소] 자리 글(손님 가입 안내 = "나중에") · 없으면 "취소" */
  cancelLabel?: string;
  /** ★★★ R162 — 설명 아래 묶음(가입하면 받는 것 — 글 한 줄로 못 담는 것) */
  extra?: ReactNode;
}

/**
 * ★★ R044 B (건우) — "취소 버튼이 따로 있는 게 못생겼다" → [취소] 를 없애고 오른쪽 위 ✕ (모든 팝업 같은 PopupClose).
 *   ✕ · 바깥 누르기 · Esc = 취소. 확인 팝업은 결정이라 뒤를 어둡게 한다 (정보 창은 어둡게 하지 않는다 — 설계 제안 · 건우 승인).
 */
export default function ConfirmModal({ title, note, actions, onCancel, kind, sheet, cancelLabel, extra }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.isComposing) return;
      e.preventDefault();
      e.stopPropagation();
      onCancel();
    };
    // ★ 캡처 단계 — Esc 가 "입력창으로 돌아가기" 같은 다른 처리보다 먼저 팝업을 닫는다
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onCancel]);
  // ★★★ R161 1-3 — 창이 닫히면 초점은 채팅 칸으로(PC · 방 · 혼자 하기) — 자동 초점 단추가 사라져 body 로 떨어지던 것
  useEffect(() => () => returnFocusToChat(), []);

  // ★★★ R135 F-3 (찬종 12-01 사진 7 · 17 — 샘플 F-1) — 묻는 창은 X 없이 [취소] [하는 일] 두 단추(같은 폭 · 48px · 하는 일이 오른쪽 · 색은 그대로)
  //   바깥 누르기 · Esc = 취소(그대로) · Enter = 하는 일(첫 초점 — R038 그대로)
  const body = (
    <>
      <p className="confirm-title">{title}</p>
      {note && <p className="confirm-note">{note}</p>}
      {extra}
      <div className="confirm-actions" data-arrow-nav>
        <button type="button" className="confirm-cancel" data-confirm-cancel onClick={onCancel}>
          {cancelLabel ?? '취소'}
        </button>
        {actions.map((a, i) => (
          <button key={a.label} type="button" className={`primary tone-${a.tone ?? (a.danger ? 'danger' : 'calm')}`} autoFocus={i === 0} disabled={a.disabled} onClick={a.onClick}>
            {a.label}
          </button>
        ))}
      </div>
    </>
  );
  return createPortal(
    <div
      className="modal-back popup-back"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      {sheet ? (
        <Sheet id={sheet} className="modal confirm-modal" title="" label={typeof title === 'string' ? title : undefined} role="alertdialog" bare closable={false} onClose={onCancel} data={{ kind }}>
          {body}
        </Sheet>
      ) : (
        <div className="modal confirm-modal" role="alertdialog" aria-modal="true" data-kind={kind}>
          {body}
        </div>
      )}
    </div>,
    document.body,
  );
}
