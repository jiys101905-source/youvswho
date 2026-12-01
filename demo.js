// YOU vs WHO — presentation demo data (all fictional: athletes, boxes, posts).
// Runs on the real clock: December's series is live (1주차 온라인 예선 진행 중) with a live leaderboard,
// The league's first series (December) is in 1주차 with a live leaderboard. No history, no champions yet.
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

// ---- the league starts this month: everyone is new, only December 1주차 exists so far
const ALL = [...MEN, ...WOMEN].map((p) => ({ id: p.id, name: p.name, gender: p.gender, box: p.box, rating: 1500, wins: 0, losses: 0, weeksPlayed: 0, pro: R() < 0.6, demo: true, _ab: p._ab }));
const U = (id) => ALL.find((u) => u.id === id);

// ---- 1주차 (WHO'S NEXT) live: about two thirds have submitted so far
const LIVE = {};
for (const g of ["M", "F"]) {
  const ppl = ALL.filter((u) => u.gender === g);
  const sub = ppl.filter(() => R() < 0.64);
  const rows = sub.map((u) => ({ uid: u.id, name: u.name, box: u.box, ...scoreOf(u, "AMRAP") })).sort((a, b) => a.sortKey - b.sortKey);
  sub.forEach((u) => (u.weeksPlayed = 1));
  LIVE[g] = { rows, entered: ppl.length };
}

// ---- community (minutes before page load, so it always reads as "today")
const T = Date.now();
const ago = (min) => ({ seconds: Math.floor((T - min * 60000) / 1000) });
const lv = (g, i) => U(LIVE[g].rows[i].uid);
const FEED = [
  [lv("M", 0), `1주차 첫날 바로 찍었어요. ${LIVE.M.rows[0].score} — 로우에서 칼로리 욕심낸 게 끝까지 먹혔네요.`, 14],
  [lv("F", 2), "토투바 10개 끊지 않고 가는 게 관건이었어요. 3라운드부터 손바닥 불남 🔥", 37],
  [{ id: "fan1", name: "성수동 러너" }, "실시간 순위 보는 재미가 있네요. 우리 박스 코치님 지금 남자 상위권!", 58],
  [lv("M", 1), "첫 시즌 첫 주라 다들 출발선이 같네요. 2주차엔 바로 옆 순위랑 1대1이라 순위 한 칸이 진짜 중요해요.", 92],
  [lv("M", 7), "AI 심판으로 미리 렙 세 보니까 덤벨 스내치 머리 위에서 멈춤 안 한 거 하나 안 쳐줌… 다시 찍습니다", 125],
  [{ id: "fan2", name: "아이언팩토리 코치" }, "오늘 저녁 7시에 박스에서 1주차 단체 촬영해요. 회원분들 삼각대 챙겨 오세요!", 160],
  [lv("F", 0), "여자부 지금 1위! 첫 시즌 첫 우승은 제가 가져갈게요. 26일 왕십리 CrossFit Hittup에서 만나요", 210],
  [lv("M", 20), "2주차용 제 WOD는 벌써 짜 놨어요. 10분 안에 끝나는 짧고 굵은 걸로요 😏", 280],
  [{ id: "fan3", name: "크로스핏 입문 3개월" }, "예선 처음 나가봐요. 2주차엔 바로 옆 순위랑 1대1이라던데, 내 WOD는 뭘로 내야 할까요?", 340],
  [lv("F", 11), "언더독이 자기 WOD 들고 가는 구조라 순위 낮아도 해볼 만할 것 같아요. 이게 YOU vs WHO구나", 520],
  [{ id: "fan4", name: "부산 오션블록" }, "12월 결승 26일 토요일 왕십리역 2번 출구 Hittup 맞죠? 부산에서도 단체로 올라갑니다", 760],
].map(([u, text, min], i) => ({ id: "dfeed" + i, uid: u.id, name: u.name, text, at: ago(min) }));

export const DEMO = {
  season(base) {
    return {
      ...base, id: DEMO_SEASON, title: "2026년 12월 시리즈", current: "W1",
      status: { W1: "live", W2: "wait", W3: "wait", FINAL: "wait" },
      bracket: {}, bracketNames: {}, bracketSeeds: {},
      final: { ...base.final, box: "CrossFit Hittup · 서울 왕십리역 2번 출구", sponsors: 0 },
      _demo: true,
    };
  },
  counts: { users: MEN.length + WOMEN.length, pro: ALL.filter((u) => u.pro).length, viewer: 0, boxes: 0, boost: 0 },   // pool = Pro 70%
  users: (g) => ALL.filter((u) => u.gender === g),
  user: (id) => U(id) || null,
  live: (g) => LIVE[g],
  feed: FEED,
};
