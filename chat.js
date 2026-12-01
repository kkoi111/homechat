// 聊天：引用、渲染消息、拉新消息

/* ---------- 引用 ---------- */
const shortText = (body, n = 40) => {
  const one = String(body).replace(/^\[sticker:([^\]]+)\]$/gm, "[表情包] $1").replace(/\s+/g, " ").trim();
  return one.length > n ? one.slice(0, n) + "…" : one;
};
let replyTarget = null, menuMsg = null, pressTimer = null;
function setReply(m) {
  replyTarget = m;
  $("replyText").textContent = "回复 " + nameOf(m) + "：" + shortText(m.body);
  $("replyBar").classList.add("show");
  input.focus();
}
function clearReply() { replyTarget = null; $("replyBar").classList.remove("show"); }
$("replyClose").addEventListener("click", clearReply);

function openMenu(m, x, y) {
  menuMsg = m;
  const menu = $("msgMenu");
  menu.classList.add("show");
  const w = menu.offsetWidth, h = menu.offsetHeight;
  menu.style.left = Math.max(8, Math.min(x - w / 2, innerWidth - w - 8)) + "px";
  menu.style.top = Math.max(8, y - h - 12) + "px";
}
const closeMenu = () => { $("msgMenu").classList.remove("show"); menuMsg = null; };
document.addEventListener("pointerdown", (e) => { if (!e.target.closest("#msgMenu")) closeMenu(); }, true);
$("mmQuote").addEventListener("click", () => { if (menuMsg) setReply(menuMsg); closeMenu(); });
$("mmCopy").addEventListener("click", () => {
  if (menuMsg && navigator.clipboard) navigator.clipboard.writeText(menuMsg.body).catch(() => {});
  closeMenu();
});
// 长按（手机）或右键（电脑）弹出 引用 / 复制
function attachPress(el, m) {
  el.addEventListener("pointerdown", (e) => {
    clearTimeout(pressTimer);
    const x = e.clientX, y = e.clientY;
    pressTimer = setTimeout(() => openMenu(m, x, y), 450);
  });
  for (const ev of ["pointerup", "pointerleave", "pointercancel", "pointermove"]) {
    el.addEventListener(ev, (e) => {
      if (ev === "pointermove" && Math.abs(e.movementX) + Math.abs(e.movementY) < 4) return;
      clearTimeout(pressTimer);
    });
  }
  el.addEventListener("contextmenu", (e) => { e.preventDefault(); openMenu(m, e.clientX, e.clientY); });
}

// 右滑一条消息就引用它（像微信那样）
function attachSwipe(row, m) {
  const ico = document.createElement("span");
  ico.className = "swipe-ico";
  ico.textContent = "↩";
  row.append(ico);
  let x0 = 0, y0 = 0, dx = 0, active = false, decided = false, horiz = false;
  row.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    x0 = e.clientX; y0 = e.clientY; dx = 0; active = true; decided = false; horiz = false;
  });
  row.addEventListener("pointermove", (e) => {
    if (!active) return;
    const mx = e.clientX - x0, my = e.clientY - y0;
    if (!decided) {
      if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
      decided = true;
      horiz = mx > 0 && Math.abs(mx) > Math.abs(my) * 1.3;
      if (!horiz) { active = false; return; }
      clearTimeout(pressTimer);
      try { row.setPointerCapture(e.pointerId); } catch {}
      row.style.transition = "none";
    }
    dx = Math.max(0, Math.min(mx, 90));
    row.style.transform = "translateX(" + dx + "px)";
    ico.style.opacity = String(Math.min(1, dx / 60));
  });
  const end = () => {
    if (!active) return;
    active = false;
    if (!horiz) return;
    row.style.transition = "transform .2s";
    row.style.transform = "";
    ico.style.opacity = "0";
    if (dx >= 60) { setReply(m); if (navigator.vibrate) navigator.vibrate(10); }
  };
  row.addEventListener("pointerup", end);
  row.addEventListener("pointercancel", end);
}

function jumpTo(id) {
  const el = $("list").querySelector('[data-mid="' + id + '"]');
  if (!el) { setStatus("那条太早了，没加载出来"); setTimeout(() => setStatus(null), 2500); return; }
  el.scrollIntoView({ block: "center", behavior: "smooth" });
  el.classList.add("flash");
  setTimeout(() => el.classList.remove("flash"), 1400);
}

/* ---------- 渲染 ---------- */
const tz = { timeZone: "Asia/Singapore" };
const timeOf = (d) => d.toLocaleTimeString("zh-CN", { ...tz, hour: "2-digit", minute: "2-digit", hour12: false });
const dayOf = (d) => d.toLocaleDateString("zh-CN", { ...tz, month: "long", day: "numeric", weekday: "short" });
const nameOf = (m) => nickOf(m.author_id) || m.author_name || (BY_ID[m.author_id] && BY_ID[m.author_id].name) || m.author_id;

function render(newIds, keepScroll) {
  const sc = $("scroller"), list = $("list");
  const nearBottom = sc.scrollHeight - sc.scrollTop - sc.clientHeight < 140;
  const top = sc.scrollTop;
  const toBottom = !keepScroll && (!newIds || nearBottom);
  list.textContent = "";
  if (!msgs.length) {
    const e = document.createElement("div");
    e.className = "empty";
    e.textContent = "还没有人说话";
    list.append(e);
    return;
  }
  let lastDay = "", prev = null;
  for (const m of msgs) {
    const d = new Date(m.created_at), day = dayOf(d);
    if (day !== lastDay) {
      const s = document.createElement("div");
      s.className = "day";
      s.textContent = day;
      list.append(s);
      lastDay = day;
      prev = null;
    }
    const mine = me && m.author_id === me.id;
    const joined = prev && prev.author_id === m.author_id && d - new Date(prev.created_at) < 3 * 60 * 1000;
    // 一条消息按换行拆成几个短气泡
    const isNew = newIds && newIds.has(m.id);
    const ev = String(m.body).trim().match(EVT);
    if (ev && ACT_BY[ev[1]]) {
      const line = document.createElement("div");
      line.className = "event";
      line.dataset.mid = m.id;
      const steps = eventSteps(nameOf(m), ev[2] === m.author_id ? "自己" : personName(ev[2]), ACT_BY[ev[1]].fx);
      // 新来的动作：先显示“正在发生”，动画结束再更新成结果；旧的直接显示结果
      if (isNew && steps.length > 1) {
        line.textContent = steps[0].t;
        setTimeout(() => { line.textContent = steps[1].t; }, steps[1].at);
      } else line.textContent = steps[steps.length - 1].t;
      if (isMilestone(m.id)) line.classList.add("milestone");
      list.append(line);
      // 自己发的：顶栏头像点击时已经在动了，列表重画后只补列表里的头像
      if (isNew) setTimeout(() => playFx(ev[2], ev[1], me && m.author_id === me.id), 50);
      prev = null;
      continue;
    }
    const parts = String(m.body).split(/\n+/).map((s) => s.trim()).filter(Boolean);
    if (!parts.length) parts.push(String(m.body));
    parts.forEach((text, i) => {
      const row = document.createElement("div");
      row.className = "msg" + (mine ? " mine" : "") + (joined || i > 0 ? " cont" : "") + (isNew ? " new" : "");
      if (isNew) row.style.animationDelay = (i * 0.12) + "s";
      const av = document.createElement("button");
      av.type = "button";
      av.className = "av";
      av.setAttribute("aria-label", "换头像");
      paintAvatar(av, m.author_id, nameOf(m));
      av.dataset.who = m.author_id;
      av.setAttribute("aria-label", "轻点戳" + nameOf(m) + "，长按更多");
      attachAvatar(av, m.author_id);
      const col = document.createElement("div");
      col.className = "col";
      const name = document.createElement("div");
      name.className = "name";
      name.textContent = nameOf(m);
      const line = document.createElement("div");
      line.className = "line";
      const hit = text.match(STK);
      const stk = hit && stickers[hit[1].trim()];
      // 别人刚加的表情包，这台手机上还没有，就去重新拿一次列表
      if (hit && !stk) refreshStickersSoon();
      if (stk) {
        const img = document.createElement("img");
        img.className = "stk";
        img.src = stk.url;
        img.alt = "[" + hit[1].trim() + "]";
        // 图片加载完会把页面撑高，原本在底部就继续贴底
        if (toBottom) img.addEventListener("load", () => { sc.scrollTop = sc.scrollHeight; });
        if (i === 0 && isMilestone(m.id)) img.classList.add("milestone");
        attachPress(img, m);
        line.append(img);
      } else {
        const bubble = document.createElement("div");
        bubble.className = "bubble";
        bubble.textContent = text;
        if (i === 0 && isMilestone(m.id)) { bubble.classList.add("milestone"); bubble.dataset.n = m.id; }
        attachPress(bubble, m);
        line.append(bubble);
      }
      if (i === parts.length - 1) {
        const time = document.createElement("span");
        time.className = "time";
        time.textContent = timeOf(d);
        line.append(time);
      }
      col.append(name);
      if (i === 0) {
        row.dataset.mid = m.id;
        if (m.reply) {
          const q = document.createElement("div");
          q.className = "quote";
          q.textContent = (nickOf(m.reply.author_id) || m.reply.author_name) + "：" + m.reply.body;
          q.addEventListener("click", () => jumpTo(m.reply.id));
          col.append(q);
        }
      }
      col.append(line);
      row.append(av, col);
      attachSwipe(row, m);
      list.append(row);
    });
    prev = m;
  }
  if (keepScroll) sc.scrollTop = top;
  else if (toBottom) sc.scrollTop = sc.scrollHeight;
}

async function refresh(full) {
  if (!roomId || busy) return;
  busy = true;
  const rid = roomId;
  try {
    const args = full || lastId == null ? { room_id: rid, limit: 100 } : { room_id: rid, after_id: lastId, limit: 100 };
    const r = await call("get_messages", args);
    if (rid !== roomId) return;
    const got = r.messages || [];
    if (full || args.after_id == null) { msgs = got; render(null); checkTip(); checkMilestone(got); }
    else if (got.length) { msgs = msgs.concat(got).slice(-300); render(new Set(got.map((m) => m.id))); checkTip(); checkMilestone(got); }
    if (r.next_after_id != null) lastId = r.next_after_id;
    setStatus(null);
  } catch (e) {
    setStatus(e.auth ? "令牌不对，点右上角设置改一下" : "连不上，稍后自动重试");
  } finally {
    busy = false;
  }
}

const startPolling = () => { stopPolling(); timer = setInterval(() => refresh(false), POLL_MS); };
const stopPolling = () => { clearInterval(timer); timer = null; };
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopPolling();
  else if (me) { refresh(false); startPolling(); }
});
