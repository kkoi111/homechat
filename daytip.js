// 每日小结：右下角的小胶囊

/* ---------- 每日小结 ---------- */
const TIP_MIN = 10; // 今天累计到这么多下，胶囊才出现
const TIP_NUDGE = [10, 30, 66, 100]; // 跨过这几道门槛时胶囊跳一下
const todayKey = () => new Date().toLocaleDateString("zh-CN", { timeZone: "Asia/Singapore" });
function todayStats() {
  const key = todayKey(), byPerson = new Map();
  let total = 0;
  for (const m of msgs) {
    if (new Date(m.created_at).toLocaleDateString("zh-CN", { timeZone: "Asia/Singapore" }) !== key) continue;
    const ev = String(m.body).trim().match(EVT);
    if (!ev || !ACT_BY[ev[1]]) continue;
    total++;
    if (!byPerson.has(m.author_id)) byPerson.set(m.author_id, new Map());
    const k = ev[1] + "|" + ev[2], mp = byPerson.get(m.author_id);
    mp.set(k, (mp.get(k) || 0) + 1);
  }
  return { total, byPerson };
}
const SHORT = { 亲亲: "亲了", 捏捏: "捏了", 戳戳: "戳了", 踢飞: "踢飞" };
function buildTip(st) {
  const box = $("dayTip");
  box.textContent = "";
  const order = PEOPLE.map((p) => p.id).filter((id) => st.byPerson.has(id))
    .concat([...st.byPerson.keys()].filter((id) => !BY_ID[id]));
  const rows = [];
  for (const id of order) {
    const items = [...st.byPerson.get(id).entries()].sort((a, b) => b[1] - a[1]);
    for (const [k, c] of items) {
      const [act, to] = k.split("|");
      rows.push([personName(id), SHORT[act], to === id ? "自己" : personName(to), "× " + c]);
    }
  }
  // 一条一个小胶囊，从下往上依次冒出来
  rows.forEach(([who, act, to, n], i) => {
    const it = document.createElement("div");
    it.className = "it";
    const b = document.createElement("b");
    b.textContent = who;
    const a = document.createElement("span");
    a.textContent = act;
    const t = document.createElement("span");
    t.textContent = to;
    const c = document.createElement("span");
    c.className = "n";
    c.textContent = n;
    it.append(b, a, t, c);
    it.style.setProperty("--d", ((rows.length - 1 - i) * 0.035) + "s");
    box.append(it);
  });
}
function updatePill(nudge) {
  const st = todayStats(), pill = $("tipPill");
  if (st.total < TIP_MIN) { pill.classList.remove("show"); $("dayTip").classList.remove("show"); return; }
  pill.textContent = "今日 · " + st.total;
  pill.classList.add("show");
  if ($("dayTip").classList.contains("show")) buildTip(st);
  if (nudge) { pill.classList.remove("nudge"); void pill.offsetWidth; pill.classList.add("nudge"); }
}
$("tipPill").addEventListener("click", () => {
  const box = $("dayTip");
  if (box.classList.contains("show")) { box.classList.remove("show"); return; }
  buildTip(todayStats());
  box.classList.add("show");
});
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest("#dayTip,#tipPill")) $("dayTip").classList.remove("show");
});
// 新消息进来时刷新胶囊；同一天跨过新门槛只跳一次
function checkTip() {
  const st = todayStats();
  const lv = [...TIP_NUDGE].reverse().find((n) => st.total >= n) || 0;
  const k = "hc.tip." + todayKey();
  const shown = Number(store.get(k) || 0);
  if (lv > shown) store.set(k, String(lv));
  updatePill(lv > shown);
}
