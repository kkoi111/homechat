// 小动作：长按头像的圆形菜单、亲亲捏捏戳戳踢飞的动画

/* ---------- 小动作 ---------- */
// 消息里单独一行 [互动:动作:对象id]，比如 [互动:捏一捏:ren]
const ACTS = [
  { k: "亲亲", ch: "亲", v: "亲了亲", fx: "kiss", c: "#f06a9b" },
  { k: "捏捏", ch: "捏", v: "捏了捏", fx: "squish", c: "#f29a3e" },
  { k: "戳戳", ch: "戳", v: "戳了戳", fx: "poke", c: "#4f8ef7" },
  { k: "踢飞", ch: "踢", v: "一脚踢飞了", fx: "kick", c: "#e5484d" },
];
const ICON_ATTR = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
const ICON = {
  // 爱心
  kiss: '<path fill="currentColor" d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/>',
  // 两根手指捏在一起
  squish: '<path d="M3.8 4.3 13.3 8.5A1.9 1.9 0 0 1 11.7 11.9L2.2 7.7"/><path d="M3.8 19.7 13.3 15.5A1.9 1.9 0 0 0 11.7 12.1L2.2 16.3"/><path d="M16.4 12h2.4M16.6 9.1l1.9-1M16.6 14.9l1.9 1"/>',
  // 一根手指
  poke: '<path d="M2.6 18.6 12.6 8.6A2 2 0 0 1 15.4 11.4L5.4 21.4"/><path d="M17.3 6.7l1.7-1.7M18.4 10.4h2.4M13.6 5.6V3.2"/>',
  // 爪子脚印
  kick: '<path d="M7.6 17.6c0-2.6 2-4.8 4.4-4.8s4.4 2.2 4.4 4.8c0 1.5-1.1 2.2-2.2 2.2-.9 0-1.3-.5-2.2-.5s-1.3.5-2.2.5c-1.1 0-2.2-.7-2.2-2.2z"/><ellipse cx="5.6" cy="11.2" rx="1.6" ry="2.1" transform="rotate(-25 5.6 11.2)"/><ellipse cx="9.4" cy="6.9" rx="1.7" ry="2.3" transform="rotate(-8 9.4 6.9)"/><ellipse cx="14.6" cy="6.9" rx="1.7" ry="2.3" transform="rotate(8 14.6 6.9)"/><ellipse cx="18.4" cy="11.2" rx="1.6" ry="2.1" transform="rotate(25 18.4 11.2)"/>',
};
const svgOf = (fx) => "<svg " + ICON_ATTR + ">" + ICON[fx] + "</svg>";
// iPhone 网页不支持震动接口，借 iOS 开关控件自带的触感：点一下隐藏的开关就会“咔哒”一下
function haptic() {
  try { if (navigator.vibrate) navigator.vibrate(10); } catch {}
  try { $("hap").click(); } catch {}
}
const ACT_BY = Object.fromEntries(ACTS.map((a) => [a.k, a]));
const EVT = /^\[互动:([^:\]]+):([a-z]+)\]$/;

// ---- 长按头像，头顶弹出一圈圆形菜单；按住滑过去松手就选中，也可以松手后再点 ----
const radial = $("radial"), rlabel = $("rlabel");
let radialTarget = null, radialHot = null, radialDragging = false, longPressed = false;
for (const a of ACTS) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "rb";
  b.dataset.k = a.k;
  b.setAttribute("aria-label", a.k);
  b.innerHTML = svgOf(a.fx);
  b.style.setProperty("--c", a.c);
  b.addEventListener("click", () => chooseAct(a.k));
  radial.append(b);
}
function openRadial(targetId, rect) {
  radialTarget = targetId;
  const R = 84, pad = 28;
  let cx = rect.left + rect.width / 2;
  cx = Math.max(R + pad, Math.min(cx, innerWidth - R - pad));
  let cy = rect.top + rect.height / 2;
  const up = cy - R - 40 > 0; // 上面放不下就往下开
  const A0 = Math.PI * 150 / 180, A1 = Math.PI * 30 / 180; // 四个按钮，弧收窄一点
  const btns = [...radial.querySelectorAll(".rb")];
  btns.forEach((b, i) => {
    const ang = A0 - (i / (btns.length - 1)) * (A0 - A1); // 从左到右一道弧
    b.style.left = cx + "px";
    b.style.top = cy + "px";
    b.style.setProperty("--dx", Math.cos(ang) * R + "px");
    b.style.setProperty("--dy", (up ? -1 : 1) * Math.sin(ang) * R + "px");
    b.style.setProperty("--d", (i * 0.018) + "s");
    b.classList.remove("on");
  });
  rlabel.style.left = cx + "px";
  rlabel.style.top = (cy + (up ? -R * 0.35 : R * 0.35)) + "px";
  rlabel.textContent = "对" + personName(targetId) + "…";
  radial.classList.add("show");
  requestAnimationFrame(() => radial.classList.add("open"));
  haptic();
}
function closeRadial() {
  radial.classList.remove("open", "show");
  radialTarget = null; radialHot = null; radialDragging = false;
}
function hotAt(x, y) {
  const el = document.elementFromPoint(x, y);
  const b = el && el.closest && el.closest("#radial .rb");
  if (b === radialHot) return;
  if (radialHot) radialHot.classList.remove("on");
  radialHot = b || null;
  if (radialHot) { radialHot.classList.add("on"); rlabel.textContent = radialHot.dataset.k; haptic(); }
  else rlabel.textContent = "对" + personName(radialTarget) + "…";
}
function chooseAct(k) {
  const t = radialTarget;
  closeRadial();
  if (!t) return;
  haptic();
  playFx(t, k);
  sendBody("[互动:" + k + ":" + t + "]", false);
}
radial.addEventListener("pointerdown", (e) => { if (e.target === radial || e.target === rlabel) closeRadial(); });
document.addEventListener("pointermove", (e) => { if (radialDragging) hotAt(e.clientX, e.clientY); });
document.addEventListener("pointerup", () => {
  if (!radialDragging) return;
  radialDragging = false;
  if (radialHot) chooseAct(radialHot.dataset.k); // 滑到某个按钮上松手 = 选中
});

function attachAvatar(av, targetId) {
  let t = null;
  av.addEventListener("pointerdown", (e) => {
    e.stopPropagation(); // 别让整行的右滑引用也动起来
    if (e.pointerType === "mouse" && e.button !== 0) return;
    longPressed = false;
    clearTimeout(t);
    t = setTimeout(() => {
      longPressed = true;
      radialDragging = true;
      try { av.releasePointerCapture(e.pointerId); } catch {}
      openRadial(targetId, av.getBoundingClientRect());
    }, 380);
  });
  const cancel = () => clearTimeout(t);
  av.addEventListener("pointerup", cancel);
  av.addEventListener("pointercancel", cancel);
  av.addEventListener("pointerleave", () => { if (!radialDragging) cancel(); });
  av.addEventListener("contextmenu", (e) => e.preventDefault());
  // 轻点一下 = 戳一戳
  av.addEventListener("click", () => {
    if (longPressed) { longPressed = false; return; }
    haptic();
    playFx(targetId, "戳戳");
    sendBody("[互动:戳戳:" + targetId + "]", false);
  });
}

// 在对方头像上播动画：顶栏那个，加上聊天里最近一个
function playFx(targetId, actName, listOnly) {
  const a = ACT_BY[actName];
  if (!a) return;
  const els = listOnly ? [] : [...document.querySelectorAll('.faces .av[data-id="' + targetId + '"]')];
  const inList = [...document.querySelectorAll('#list .av[data-who="' + targetId + '"]')].filter((x) => x.offsetHeight);
  if (inList.length) els.push(inList[inList.length - 1]);
  for (const el of els) {
    el.classList.remove("fx-" + a.fx);
    void el.offsetWidth; // 重新触发动画
    el.classList.add("fx-" + a.fx);
    el.addEventListener("animationend", () => el.classList.remove("fx-" + a.fx), { once: true });
    if (a.fx === "poke") {
      // 往随机一个方向被戳开
      const ang = Math.random() * Math.PI * 2;
      el.style.setProperty("--px", Math.round(Math.cos(ang) * 34) + "px");
      el.style.setProperty("--py", Math.round(Math.sin(ang) * 22) + "px");
      el.style.setProperty("--pr", Math.round((Math.random() - .5) * 40) + "deg");
    }
    if (a.fx === "kiss") heartRing(el.getBoundingClientRect());
  }
}
// 亲亲：头像周围围一圈小爱心
function heartRing(r) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const ring = document.createElement("div");
  ring.className = "heart-ring";
  ring.style.left = (r.left + r.width / 2) + "px";
  ring.style.top = (r.top + r.height / 2) + "px";
  const n = 8, R = r.width * 0.78, hs = Math.max(10, r.width * 0.3);
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
    const h = document.createElement("div");
    h.innerHTML = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 21 5 14C3.5 12.5 2 10.8 2 8.5A5.5 5.5 0 0 1 7.5 3c1.8 0 3 .5 4.5 2 1.5-1.5 2.7-2 4.5-2A5.5 5.5 0 0 1 22 8.5c0 2.3-1.5 4-3 5.5z"/></svg>';
    const sv = h.firstChild;
    sv.style.setProperty("--x", Math.cos(ang) * R + "px");
    sv.style.setProperty("--y", Math.sin(ang) * R + "px");
    sv.style.setProperty("--hs", hs + "px");
    sv.style.setProperty("--d", (i * 0.05) + "s");
    ring.append(sv);
  }
  document.body.append(ring);
  setTimeout(() => ring.remove(), 2400);
}
function eventSteps(a, t, fx) {
  if (fx === "squish") return [{ t: a + " 捏了捏 " + t + "，" + t + " 缩成了一小团" }, { t: a + " 捏了捏 " + t + "，" + t + " 又弹回来了", at: 3200 }];
  if (fx === "poke") return [{ t: a + " 戳了戳 " + t + "，" + t + " 被戳到了一边" }, { t: a + " 戳了戳 " + t + "，" + t + " 又挪回来了", at: 1800 }];
  if (fx === "kick") return [{ t: a + " 一脚把 " + t + " 踢飞了" }, { t: a + " 一脚把 " + t + " 踢飞了，" + t + " 自己走回来了", at: 3400 }];
  return [{ t: a + " 亲了亲 " + t }];
}
