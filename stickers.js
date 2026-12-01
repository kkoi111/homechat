// 表情包：选表情、加表情

/* ---------- 表情包 ---------- */
// 消息里单独一行写 [sticker:名字] 就显示成图
const STK = /^\[sticker:([^\]]+)\]$/;
let stickers = {};

function renderPicker() {
  const panel = $("stkPanel"), names = Object.keys(stickers);
  panel.textContent = "";
  $("stkBtn").hidden = false;
  const add = document.createElement("button");
  add.type = "button";
  add.className = "stk-add";
  add.textContent = "+";
  add.setAttribute("aria-label", "添加表情包");
  add.addEventListener("click", () => { togglePicker(false); openAddSticker(); });
  for (const n of names) {
    const s = stickers[n];
    const b = document.createElement("button");
    b.type = "button";
    b.title = n + (s.description ? "：" + s.description : "");
    b.setAttribute("aria-label", n);
    const img = document.createElement("img");
    img.src = s.url;
    img.alt = n;
    img.loading = "lazy";
    b.append(img);
    b.addEventListener("click", () => { togglePicker(false); sendBody("[sticker:" + n + "]", false); });
    panel.append(b);
  }
  panel.append(add);
}

/* ---------- 添加表情包 ---------- */
let addFile = null;

function openAddSticker() {
  addFile = null;
  $("stkFile").value = "";
  $("stkPreview").hidden = true;
  $("stkPreview").removeAttribute("src");
  $("stkPickBtn").textContent = "选一张图";
  $("stkName").value = "";
  $("stkDesc").value = "";
  $("stkError").textContent = "";
  $("stkSave").disabled = false;
  $("addStk").classList.add("show");
}
const closeAddSticker = () => { document.activeElement && document.activeElement.blur(); $("addStk").classList.remove("show"); };

// GIF 原样上传（保留动图）；小图原样；大图缩到 512px 以内
function prepareImage(file) {
  return new Promise((resolve, reject) => {
    const type = (file.type || "").toLowerCase();
    const ok = ["image/png", "image/jpeg", "image/gif", "image/webp"];
    if (type === "image/gif" || (ok.includes(type) && file.size <= 300 * 1024)) {
      if (file.size > 3.5 * 1024 * 1024) return reject(new Error("动图太大了，要小于 3.5 MB"));
      return resolve({ blob: file, type });
    }
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      const MAX = 512, k = Math.min(1, MAX / Math.max(im.naturalWidth, im.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(im.naturalWidth * k));
      c.height = Math.max(1, Math.round(im.naturalHeight * k));
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob((png) => {
        if (png && png.size <= 600 * 1024) return resolve({ blob: png, type: "image/png" });
        c.toBlob((jpg) => jpg ? resolve({ blob: jpg, type: "image/jpeg" }) : reject(new Error("压缩失败")), "image/jpeg", 0.85);
      }, "image/png");
    };
    im.onerror = () => { URL.revokeObjectURL(url); reject(new Error("读不了这张图")); };
    im.src = url;
  });
}
const toBase64 = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ""));
  r.onerror = () => reject(new Error("读不了这张图"));
  r.readAsDataURL(blob);
});

$("stkPickBtn").addEventListener("click", () => $("stkFile").click());
$("stkFile").addEventListener("change", () => {
  const f = $("stkFile").files && $("stkFile").files[0];
  if (!f) return;
  addFile = f;
  const p = $("stkPreview");
  if (p.src && p.src.startsWith("blob:")) URL.revokeObjectURL(p.src);
  p.src = URL.createObjectURL(f);
  p.hidden = false;
  $("stkPickBtn").textContent = "换一张";
  $("stkError").textContent = "";
});
$("stkCancel").addEventListener("click", closeAddSticker);
$("addStk").addEventListener("click", (e) => { if (e.target.id === "addStk") closeAddSticker(); });
$("stkSave").addEventListener("click", async () => {
  const name = $("stkName").value.trim();
  const description = $("stkDesc").value.trim();
  const err = $("stkError");
  if (!addFile) { err.textContent = "先选一张图"; return; }
  if (!name) { err.textContent = "起个名字"; return; }
  if (/[\[\]]/.test(name)) { err.textContent = "名字里不能有方括号"; return; }
  if (stickers[name] && !confirm("已经有叫「" + name + "」的了，要替换成这张吗？")) return;
  $("stkSave").disabled = true;
  err.textContent = "上传中…";
  try {
    const { blob, type } = await prepareImage(addFile);
    const image_base64 = await toBase64(blob);
    await call("add_sticker", { name, description, image_base64, content_type: type });
    closeAddSticker();
    await loadStickers();
    setStatus("表情包「" + name + "」加好了");
    setTimeout(() => setStatus(null), 3000);
  } catch (e) {
    err.textContent = "没加上：" + e.message;
  } finally {
    $("stkSave").disabled = false;
  }
});
function togglePicker(open) {
  const panel = $("stkPanel");
  const show = open == null ? !panel.classList.contains("show") : open;
  panel.classList.toggle("show", show);
  $("stkBtn").setAttribute("aria-expanded", String(show));
  if (show) input.blur();
}
let lastStickerFetch = 0;
function refreshStickersSoon() {
  const now = Date.now();
  if (now - lastStickerFetch < 15000) return; // 15 秒内最多拿一次
  lastStickerFetch = now;
  setTimeout(loadStickers, 0);
}
async function loadStickers() {
  lastStickerFetch = Date.now();
  try {
    const r = await call("list_stickers");
    stickers = Object.fromEntries((r.stickers || []).filter((s) => s.name && s.url).map((s) => [s.name, s]));
    renderPicker();
    render(null, true);
  } catch {
    // MCP 还没加 list_stickers 时，表情包标记先按文字显示
  }
}
