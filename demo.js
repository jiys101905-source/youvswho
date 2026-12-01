// YOU vs WHO — presentation demo data (all fictional: athletes, boxes, posts).
// Runs on the real clock: December's series is live (1주차 온라인 예선 진행 중) with a live leaderboard,
// and last month's (November) series is complete, so the bracket, champions and prediction league have history.
// Nothing here is written to Firestore; real data, where it exists, still shows alongside.

export const DEMO_SEASON = "2026-12";
export const DEMO_PREV = "2026-11";

function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R = rng(20261202);
const pick = (a) => a[Math.floor(R() * a.length)];

const FAM = ["김", "이", "박", "최", "정", "강", "조", "윤", "장", "임", "한", "오", "서", "신", "권", "황", "안", "송", "류", "홍", "문", "배", "백", "노", "허", "유", "남", "심", "구", "전"];
const MGIV = ["민준", "도윤", "지호", "현우", "준서", "건우", "우진", "선우", "서진", "민재", "태윤", "재원", "시우", "승현", "하준", "지훈", "은찬", "주원", "동현", "성민", "규민", "태호", "영재", "준혁", "상우", "한결", "다온", "로운", "이안", "윤호", "정우", "재민", "세훈", "형준", "진우", "찬영"];
const FGIV = ["서윤", "지우", "하은", "민서", "지민", "수아", "예린", "채원", "다은", "유진", "소윤", "지아", "서연", "하린", "예은", "수빈", "나연", "가은", "윤서", "연우", "다인", "세아", "은솔", "시은", "아린", "보민", "주하", "혜원", "소율", "지수"];
const BOXES = ["블랙라인 박스", "아이언팩토리", "노스게이트 CF", "레드스톤 짐", "하이바 박스", "웨어하우스 07", "바벨클럽 서울", "그라운드제로 CF", "언더독 스테이션", "부산 오션블록", "대구 스틸하우스", "광주 코어랩", "인천 하버짐", "대전 랩42"];

function makePeople(g, n) {
  const used = new Set(), out = [];
  while (out.length < n) {
    const nm = pick(FAM) + pick(g === "M" ? MGIV : FGIV);
    if (used.has(nm)) continue; used.add(nm);
    const ab = R();
    out.push({ id: `d_${g}${out.length + 1}`, name: nm, gender: g, box: pick(BOXES), _ab: ab, _r: 1380 + Math.round(ab * 400 + R() * 90), _w: 0, _l: 0, _up: 0, _upScore: 0, _weeks: 4 + Math.floor(R() * 22) });
  }
  return out;
}
const MEN = makePeople("M", 110), WOMEN = makePeople("F", 84);
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function scoreOf(p, kind) {
  const perf = Math.min(1, Math.max(0, p._ab * 0.78 + R() * 0.24));
  if (kind === "AMRAP") { const reps = Math.round(140 + perf * 140); return { score: `${Math.floor(reps / 30)}R + ${reps % 30}`, reps, sortKey: -reps }; }
  const capped = perf < 0.16, t = Math.round(780 - perf * 310);
  return { score: capped ? `CAP + ${Math.round((0.16 - perf) * 140) + 4}` : fmtTime(t), sortKey: capped ? 780 + (0.16 - perf) * 140 : t };
}
function playWeek(people, kind) {
  const rows = people.map((p) => ({ p, ...scoreOf(p, kind) })).sort((a, b) => a.sortKey - b.sortKey);
  rows.forEach((r, i) => (r.pct = 1 - i / (rows.length - 1)));
  const byRating = [...rows].sort((a, b) => b.p._r - a.p._r);
  for (let i = 0; i < byRating.length; i += 4) {
    const pod = byRating.slice(i, i + 4);
    pod.forEach((r) => { r.podW = pod.filter((o) => o !== r && o.sortKey > r.sortKey).length; r.podL = pod.length - 1 - r.podW; r.upset = pod.some((o) => o.sortKey > r.sortKey && o.p._r > r.p._r + 60); });
  }
  rows.forEach((r) => {
    r.qp = Math.round((r.podW / 3) * 50 + r.pct * 50);
    r.p._r += Math.round((r.podW - 1.5) * 14 + (r.upset ? 10 : 0)); r.p._w += r.podW; r.p._l += r.podL;
    if (r.upset) { r.p._up += 1; r.p._upScore += 40 + Math.round(R() * 40); }
  });
  return rows;
}

// ---- November in the new format: W1 qualifier → W2 1v1 (adjacent ranks) → W3 cut (top 8) → final 8
const bracket = {}, names = {}, seeds = {}, champs = {}, novW2 = {};
const fight = (a, b) => (a._ab + R() * 0.45 > b._ab + R() * 0.45 ? a : b);   // own-WOD duels: more upsets
for (const [g, people] of [["M", MEN], ["F", WOMEN]]) {
  const w1 = playWeek(people, "AMRAP").map((r) => r.p);                       // ranked
  const pairs = []; const n = w1.length; let i = n % 2 ? 1 : 0; if (n % 2) pairs.push([w1[0], null]);
  for (; i < n; i += 2) pairs.push([w1[i], w1[i + 1]]);
  const alive = pairs.map(([a, b2]) => { if (!b2) return a; const w = fight(a, b2); const l = w === a ? b2 : a; w._w += 1; l._l += 1; if (w1.indexOf(w) > w1.indexOf(l)) { w._up += 1; } return w; });
  novW2[g] = pairs.length;
  const cut = alive.map((p) => ({ p, s: p._ab * 0.85 + R() * 0.25 })).sort((x, y) => y.s - x.s).slice(0, 8).map((x) => x.p);
  seeds[g] = {}; cut.forEach((p, k) => { seeds[g][p.id] = k + 1; names[p.id] = p.name; });
  const byId = (id) => cut.find((p) => p.id === id);
  const qf = [[0, 7], [3, 4], [1, 6], [2, 5]].map(([x, y]) => { const A = cut[x], B = cut[y]; return [A.id, B.id, fight(A, B).id]; });
  const round = (prev) => { const out = []; for (let k = 0; k < prev.length; k += 2) { const A = byId(prev[k][2]), B = byId(prev[k + 1][2]); out.push([A.id, B.id, fight(A, B).id]); } return out; };
  const sf = round(qf), fin = round(sf);
  const losers = sf.map((m) => (m[2] === m[0] ? m[1] : m[0]));
  const p3 = [[losers[0], losers[1], fight(byId(losers[0]), byId(losers[1])).id]];
  bracket[g] = { QF: qf, SF: sf, F: fin, P3: p3 };
  champs[g] = byId(fin[0][2]);
}

// ---- profiles after November
const ALL = [...MEN, ...WOMEN].map((p) => ({ id: p.id, name: p.name, gender: p.gender, box: p.box, rating: p._r, wins: p._w, losses: p._l, upsets: p._up, weeksPlayed: p._weeks + 2, pro: R() < 0.55, demo: true, _ab: p._ab }));
const U = (id) => ALL.find((u) => u.id === id);
for (const g of ["M", "F"]) { const c = U(champs[g].id); c.defending = true; }
Object.keys(names).forEach((id) => (U(id).pro = true));

// ---- December 1주차 (WHO'S NEXT 1) live: about two thirds have submitted so far
const LIVE = {};
for (const g of ["M", "F"]) {
  const ppl = ALL.filter((u) => u.gender === g);
  const sub = ppl.filter((u) => u.defending || R() < 0.64);
  const rows = sub.map((u) => ({ uid: u.id, name: u.name, box: u.box, rating: Math.round(u.rating), defending: !!u.defending, ...scoreOf(u, "AMRAP") })).sort((a, b) => a.sortKey - b.sortKey);
  LIVE[g] = { rows, entered: ppl.length };
}

// ---- community (minutes before page load, so it always reads as "today")
const T = Date.now();
const ago = (min) => ({ seconds: Math.floor((T - min * 60000) / 1000) });
const lv = (g, i) => U(LIVE[g].rows[i].uid);
const other = (m) => (m[2] === m[0] ? m[1] : m[0]);
const finLoser = (g) => U(other(bracket[g].F[0]));
const r16up = (g) => bracket[g].QF.find((m) => seeds[g][m[2]] > seeds[g][other(m)] + 2);
const upM = r16up("M"), upF = r16up("F");
const FEED = [
  [lv("M", 0), `1주차 첫날 바로 찍었어요. ${LIVE.M.rows[0].score} — 로우에서 칼로리 욕심낸 게 끝까지 먹혔네요.`, 14],
  [lv("F", 2), "토투바 10개 끊지 않고 가는 게 관건이었어요. 3라운드부터 손바닥 불남 🔥", 37],
  [{ id: "fan1", name: "성수동 러너" }, "실시간 순위 보는 재미가 있네요. 우리 박스 코치님 지금 남자 상위권!", 58],
  [U(champs.M.id), "11월 챔피언으로 12월도 갑니다. 2주차에 누가 어떤 WOD를 들고 올지 벌써 긴장되네요 😅", 92],
  [lv("M", 7), "AI 심판 렙 카운트 생각보다 정확하네요. 덤벨 스내치 머리 위에서 멈춤 안 한 거 하나 안 쳐줌… 인정합니다", 125],
  [{ id: "fan2", name: "아이언팩토리 코치" }, "오늘 저녁 7시에 박스에서 1주차 단체 촬영해요. 회원분들 삼각대 챙겨 오세요!", 160],
  [U(champs.F.id), "여자부 디펜딩 챔피언 자리 지키러 왔습니다. 12월 결승 블랙라인에서 다시 만나요!", 210],
  [upM ? U(upM[2]) : lv("M", 11), upM ? `11월 결승 8강에서 ${seeds.M[upM[2]]}번 시드로 ${seeds.M[other(upM)]}번 시드를 잡았어요. 제가 고른 WOD가 딱 먹혔죠. 이번 달도 업셋 노립니다` : "이번 달은 꼭 16강 간다", 280],
  [{ id: "fan3", name: "크로스핏 입문 3개월" }, "예선 처음 나가봐요. 2주차엔 바로 옆 순위랑 1대1이라던데, 내 WOD는 뭘로 내야 할까요?", 340],
  [finLoser("M"), "11월 결승에서 상대가 고른 WOD에 당했어요. 12월 2주차용 제 WOD는 이미 짜 놨습니다", 520],
  [upF ? U(upF[2]) : lv("F", 9), upF ? `11월 파이널 8강에서 ${seeds.F[upF[2]]}번 시드로 ${seeds.F[other(upF)]}번 시드를 잡았어요. 언더독이 WOD를 고르니까 해볼 만하더라고요` : "이번 달은 정규 진출권 노립니다", 760],
  [{ id: "fan4", name: "부산 오션블록" }, "12월 결승 26일 토요일 맞죠? 부산에서도 단체로 올라갑니다", 980],
].map(([u, text, min], i) => ({ id: "dfeed" + i, uid: u.id, name: u.name, text, at: ago(min) }));
const PRED = ["윤채원", "성수동 러너", champs.M.name, "아이언팩토리 코치", lv("F", 4).name, "한로운", "부산 오션블록", lv("M", 15).name, "김태호", "오세아", lv("F", 20).name, "크로스핏 입문 3개월"]
  .map((name, i) => ({ name, uid: "dp" + i, pts: [95, 90, 85, 80, 75, 70, 70, 65, 60, 55, 45, 30][i] }));

export const DEMO = {
  season(base) {
    return {
      ...base, id: DEMO_SEASON, title: "2026년 12월 시리즈", current: "W1",
      status: { W1: "live", W2: "wait", W3: "wait", FINAL: "wait" },
      bracket, bracketNames: names, bracketSeeds: seeds, _bracketFrom: "2026년 11월 시리즈",   // last month's, complete
      final: { ...base.final, box: "블랙라인 박스 · 서울 성수", sponsors: 1500000 },
      _demo: true,
    };
  },
  counts: { users: MEN.length + WOMEN.length, pro: ALL.filter((u) => u.pro).length, viewer: 0, boxes: 0, boost: 447696 },   // pool = Pro 40% + fan boost + sponsors
  users: (g) => ALL.filter((u) => u.gender === g),
  user: (id) => U(id) || null,
  live: (g) => LIVE[g],
  champions: () => ({ M: champs.M.name, F: champs.F.name }),
  feed: FEED,
  predictions: PRED,
  boosts: (id) => (U(id)?.defending ? 120000 : names[id] ? 35000 : 6000),
};
