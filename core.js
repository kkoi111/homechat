// 基础：配置、本地存储、头像、昵称、和服务器说话

const DEFAULT_BASE = "https://sixkoxtwsslrnrfythmr.supabase.co/functions/v1/chat-mcp";
const PEOPLE = [
  { id: "yiyi", name: "衣衣", ch: "衣" },
  { id: "ren", name: "蓮", ch: "蓮" },
  { id: "kai", name: "小宝", ch: "宝" },
];
const BY_ID = Object.fromEntries(PEOPLE.map((p) => [p.id, p]));
const POLL_MS = 4000;

const $ = (id) => document.getElementById(id);
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};

let cfg = { base: store.get("hc.base") || DEFAULT_BASE, token: store.get("hc.token") || "" };
let me = null, roomId = "", lastId = null, msgs = [], timer = null, busy = false, seq = 0;

/* ---------- 头像 ---------- */
const avatarOf = (id) => store.get("hc.av." + id);
const nickOf = (id) => store.get("hc.nick." + id);
let serverRoomName = "我们家";
const roomTitle = () => store.get("hc.title") || serverRoomName;
function paintTitle() { $("title").textContent = roomTitle(); document.title = roomTitle(); }

function paintAvatar(el, id, fallbackName) {
  const p = BY_ID[id];
  const img = avatarOf(id);
  el.className = el.className.replace(/\b(yiyi|ren|kai|other|img)\b/g, "").trim() + " " + (p ? id : "other");
  el.textContent = p ? p.ch : (fallbackName || "?").slice(0, 1);
  if (img) { el.style.backgroundImage = "url(" + img + ")"; el.classList.add("img"); }
  else { el.style.backgroundImage = ""; }
}
function paintStatic() {
  document.querySelectorAll(".faces .av, .setup-faces .av").forEach((el) => paintAvatar(el, el.dataset.id));
}

function shrink(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      const S = 192, c = document.createElement("canvas");
      c.width = c.height = S;
      const side = Math.min(im.naturalWidth, im.naturalHeight);
      const sx = (im.naturalWidth - side) / 2, sy = (im.naturalHeight - side) / 2;
      c.getContext("2d").drawImage(im, sx, sy, side, side, 0, 0, S, S);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.85));
    };
    im.onerror = () => { URL.revokeObjectURL(url); reject(new Error("读不了这张图")); };
    im.src = url;
  });
}

let pickingFor = null;
function renderPeople() {
  const box = $("people");
  box.textContent = "";
  for (const p of PEOPLE) {
    const row = document.createElement("div");
    row.className = "person";
    const av = document.createElement("span");
    av.className = "av";
    paintAvatar(av, p.id);
    const who = document.createElement("input");
    who.className = "who";
    who.maxLength = 12;
    who.placeholder = p.name;
    who.value = nickOf(p.id) || "";
    who.setAttribute("aria-label", p.name + " 的昵称");
    who.addEventListener("change", () => {
      const v = who.value.trim();
      if (v) store.set("hc.nick." + p.id, v); else store.del("hc.nick." + p.id);
      render(null, true);
    });
    const acts = document.createElement("div");
    acts.className = "acts";
    const pick = document.createElement("button");
    pick.type = "button";
    pick.className = "pick";
    pick.textContent = "换头像";
    pick.addEventListener("click", () => { pickingFor = p.id; $("filePick").value = ""; $("filePick").click(); });
    acts.append(pick);
    if (avatarOf(p.id)) {
      const reset = document.createElement("button");
      reset.type = "button";
      reset.textContent = "恢复";
      reset.addEventListener("click", () => { store.del("hc.av." + p.id); refreshAvatars(); });
      acts.append(reset);
    }
    row.append(av, who, acts);
    box.append(row);
  }
}
function refreshAvatars() { paintStatic(); renderPeople(); render(null, true); }

$("filePick").addEventListener("change", async () => {
  const f = $("filePick").files && $("filePick").files[0];
  if (!f || !pickingFor) return;
  try {
    const data = await shrink(f);
    if (!store.set("hc.av." + pickingFor, data)) throw new Error("手机存不下了");
    refreshAvatars();
  } catch (e) {
    setStatus(e.message);
  }
});

const openAvatars = () => { $("roomName").value = store.get("hc.title") || ""; $("roomName").placeholder = serverRoomName; renderPeople(); $("avatars").classList.add("show"); };
$("roomName").addEventListener("change", () => {
  const v = $("roomName").value.trim();
  if (v) store.set("hc.title", v); else store.del("hc.title");
  paintTitle();
});
$("headBtn").addEventListener("click", openAvatars);
$("facesBtn").addEventListener("click", openAvatars);
$("avatarsClose").addEventListener("click", () => { document.activeElement && document.activeElement.blur(); $("avatars").classList.remove("show"); render(null, true); });
$("avatars").addEventListener("click", (e) => { if (e.target.id === "avatars") $("avatars").classList.remove("show"); });

/* ---------- 网络 ---------- */
const setStatus = (t) => { $("status").textContent = t == null ? (nickOf("ren") || "蓮") + "和" + (nickOf("kai") || "小宝") + "都在" : t; };

async function call(name, args = {}) {
  const res = await fetch(cfg.base.replace(/\/+$/, "") + "/" + encodeURIComponent(cfg.token), {
    method: "POST",
    headers: { "Content-Type": "application/json", "Accept": "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++seq, method: "tools/call", params: { name, arguments: args } }),
  });
  if (res.status === 401) throw Object.assign(new Error("令牌不对"), { auth: true });
  if (!res.ok) throw new Error("服务器返回 " + res.status);
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  if (data.result.isError) throw new Error(data.result.content?.[0]?.text || "出错了");
  return data.result.structuredContent || {};
}

const personName = (id) => nickOf(id) || (BY_ID[id] && BY_ID[id].name) || id;
