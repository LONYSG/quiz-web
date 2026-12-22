// G171 — 고침-36 입력 만들기(의의 11장 · 근거는 g171-pages 가 연 문서) → web-desk/tone/보낼것/새카드-고침-36.json
import { readFileSync, writeFileSync } from 'node:fs';
const X = JSON.parse(readFileSync('tmp/g171/ctx.json', 'utf8'));
// 연 문서에서 GEN 이 읽은 보탬 사실(sigUrl 과 같은 문서)
const MORE = {
  10575: '이규보가 대신 쓴 글에 활자로 28부를 찍어 여러 관청에 나누어 두게 했다는 기록이 있다. 글에 연대는 없고, 이 글을 명한 최이가 진양후가 된 1234년과 이규보가 죽은 1241년 사이에 찍은 것으로 본다.',
  10715: '닉스타말화한 옥수수는 갈기 쉽고 영양가와 향·맛이 좋아지며 곰팡이독이 줄어든다. 옥수수 단백질의 트립토판을 몸이 더 잘 쓰게 해 니아신 결핍을 막는 데 도움이 된다.',
  10758: '토르데시야스 조약은 대서양의 분계선만 정하고 동쪽의 반대 자오선은 정하지 않았다. 두 나라는 말루쿠 제도를 두고 다투고 있었다.',
  10794: '5세기 무렵부터 12세기까지 이어졌고, 중국의 승려 현장과 의정도 여기에서 배웠다.',
  10818: '그룹이 해체된 뒤에도 이 양식은 1980년대 중반~1990년대 중반 대중문화에 널리 퍼졌다. 색이 화려하고 추상적인 장식과 비대칭 모양이 특징이다.',
  10970: '향약은 우리 땅에서 나는 약재를 뜻한다. 중국산 약재는 당재라고 불렀다. 세종은 우리나라 사람의 병에는 우리 풍토에 맞고 우리 땅에서 나는 약재가 더 효과적이라고 보았다.',
  11181: '여러 이야기가 영화와 텔레비전 같은 다른 매체로 옮겨졌다.',
  11300: '과장된 몸짓과 낭랑하게 읊는 연기를 거부하고, 관객에게 등을 돌린 연기와 실물 소도구를 무대에 올렸다.',
  11485: '64회로 된 장편이며 「구운몽」 분량의 3배나 된다.',
  12247: '어떤 큰 수 N 에 가까운 정수 하나를 무작위로 골랐을 때 그 수가 소수일 확률은 N 의 자연로그분의 1에 가깝다.',
  12354: '홀 전도율의 측정값은 10억분의 1보다 정밀하게 정수배(또는 분수배)와 맞는다.',
};
const items = X.map((x) => {
  const r = x.row;
  const fixes = [{ field: 'explanation', span: r.explanation, why: `이 이름이 왜 문제로 나왔는지가 세 칸에 없다 — ${x.why}`, right: 'significance 와 sigMore 의 사실로 의의를 한 문장 넣는다. 지금 해설의 이야기와 한 흐름으로 이어지게 다시 짜도 된다' }];
  if (x.id === 10575) fixes.push({ field: 'question', span: '1234년에', why: '문서에 연대가 적혀 있지 않다. 1234년과 1241년 사이에 찍은 것으로 본다', right: '1234년에서 1241년 사이에 찍은 것으로 바르게 고친다. 나머지 질문 글은 그대로' });
  return { key: x.key, chunk: x.chunk, id: x.id, significance: x.significance, sigQuote: x.sigQuote, sigUrl: x.sigUrl, sigMore: MORE[x.id], needMaterial: false, fixes,
    card: { key: x.key, answer: r.display_answer, also: r.answers.filter((a) => a !== r.display_answer), sub: x.cat.split(' > ').pop(), grade: r.g, question: r.question_text, hint: r.general_hint, explanation: r.explanation, status: 'ready', note: '' }, material: x.mat ?? null };
});
writeFileSync('web-desk/tone/보낼것/새카드-고침-36.json', JSON.stringify({ done: true, note: 'V158 explain 11장 — 중요한데 의의가 카드에 없는 이름(G171)', items }, null, 1) + '\n');
console.log(items.length, items.filter((x) => !x.material).map((x) => x.id));
