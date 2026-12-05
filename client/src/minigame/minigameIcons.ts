// ★★★ R139 1-B — 미니게임 그림(lucide 한 벌) — 옛 MinigameCatalog.tsx(로비 연습 · 옛 고르기 창)를 지우며 그림 표만 옮겼다(미니게임 판 머리가 쓴다)
import {
  ArrowLeftRight, Spade, CircleCheckBig, ListOrdered, MessagesSquare, Shuffle, Beef, CalendarClock, Circle, Gauge, Hand, Image as ImageIcon, Keyboard, Ruler, Scale, ScanSearch, Tag, TriangleRight, Users, Zap,
  type LucideIcon,
} from 'lucide-react';
import type { MinigameKey } from '@quiz/shared';

export const MINIGAME_ICONS: Record<MinigameKey, LucideIcon> = {
  ox: CircleCheckBig,
  order: ListOrdered,
  many: MessagesSquare,
  unique: Shuffle,
  cake: Beef,
  balance: Scale,
  reaction: Zap,
  typing: Keyboard,
  circle: Circle,
  angle: TriangleRight,
  price: Tag,
  photo: ImageIcon,
  estimate: Ruler,
  which: ArrowLeftRight,
  photoyear: CalendarClock,
  minority: Users,
  oddone: ScanSearch,
  gauge: Gauge,
  blackjack: Spade,
  tap: Hand,
};
