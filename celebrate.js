// 整千条庆祝：撒花、金边

/* ---------- 整千条庆祝 ---------- */
// 第 1000、2000、3000… 条：撒花一次，那条消息永远带金边
const isMilestone = (id) => Number(id) >= 1000 && Number(id) % 1000 === 0;

function celebrate(n) {
  const banner = document.createElement("div");
  banner.className = "cel-banner";
  const big = document.createElement("div");
  big.className = "big";
  big.textContent = "🎉 第 " + n + " 条！";
  const small = document.createElement("div");
  small.className = "small";
  small.textContent = PEOPLE.map((p) => personName(p.id)).join(" · ");
  banner.append(big, small);
  document.body.append(banner);
  setTimeout(() => banner.remove(), 3800);
  haptic();

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const canvas = document.createElement("canvas");
  canvas.id = "celCanvas";
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const fit = () => { canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  fit();
  addEventListener("resize", fit);

  // 家里的颜色：黄气泡、衣衣粉、蓮绿、小宝棕，再加白和天蓝
  const colors = ["#fee500", "#f5b301", "#f29abf", "#5fb3a1", "#d8b48a", "#ffffff", "#8fb3d9"];
  const pieces = [];
  const spawn = (count, fromSides) => {
    for (let i = 0; i < count; i++) {
      const left = Math.random() < 0.5;
      pieces.push({
        x: fromSides ? (left ? -10 : innerWidth + 10) : Math.random() * innerWidth,
        y: fromSides ? innerHeight * (0.55 + Math.random() * 0.3) : -20 - Math.random() * innerHeight * 0.3,
        vx: fromSides ? (left ? 1 : -1) * (5 + Math.random() * 6) : (Math.random() - 0.5) * 2,
        vy: fromSides ? -(9 + Math.random() * 7) : 2 + Math.random() * 3,
        w: 6 + Math.random() * 6, h: 8 + Math.random() * 8,
        rot: Math.random() * Math.PI * 2, vr: (Math.random() - 0.5) * 0.3,
        wob: Math.random() * Math.PI * 2,
        color: colors[(Math.random() * colors.length) | 0],
        round: Math.random() < 0.25, alpha: 1,
      });
    }
  };
  spawn(90, true); // 先从两边炸开
  const DUR = 3600, t0 = performance.now();
  let tick = 0;
  const frame = (t) => {
    const el = t - t0;
    if (el < DUR * 0.55 && tick++ % 3 === 0) spawn(4, false); // 再从顶上飘一阵
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (let i = pieces.length - 1; i >= 0; i--) {
      const p = pieces[i];
      p.vy = Math.min(p.vy + 0.18, 6);
      p.vx *= 0.99;
      p.wob += 0.08;
      p.x += p.vx + Math.sin(p.wob) * 0.6;
      p.y += p.vy;
      p.rot += p.vr;
      if (el > DUR * 0.7) p.alpha -= 0.02;
      if (p.y > innerHeight + 30 || p.alpha <= 0) { pieces.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.max(p.alpha, 0);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2); ctx.fill(); }
      else ctx.fillRect(-p.w / 2, -p.h / 2, p.w * Math.abs(Math.cos(p.wob)), p.h); // 纸片翻面
      ctx.restore();
    }
    if (pieces.length || el < DUR) requestAnimationFrame(frame);
    else { removeEventListener("resize", fit); canvas.remove(); }
  };
  requestAnimationFrame(frame);
}

// 每个整千条在这台手机上只撒一次花；当时不在，下次打开也补上
function checkMilestone(list) {
  const hit = list.find((m) => isMilestone(m.id) && !store.get("hc.cel." + m.id));
  if (!hit) return;
  store.set("hc.cel." + hit.id, "1");
  setTimeout(() => celebrate(hit.id), 500);
}
