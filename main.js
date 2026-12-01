// 发送、设置、启动（最后加载）

/* ---------- 发送 ---------- */
const input = $("input"), send = $("send");
function autosize() { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 130) + "px"; }
input.addEventListener("input", autosize);

input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing && matchMedia("(pointer: fine)").matches) {
    e.preventDefault();
    $("composer").requestSubmit();
  }
});
async function sendBody(body, fromInput) {
  if (!body || !roomId) return;
  send.disabled = true;
  try {
    const args = { room_id: roomId, body };
    if (replyTarget) args.reply_to = replyTarget.id;
    await call("send_message", args);
    clearReply();
    if (fromInput) { input.value = ""; autosize(); }
    await refresh(false);
  } catch (err) {
    setStatus("没发出去：" + err.message);
  } finally {
    send.disabled = false;
    if (fromInput) input.focus();
  }
}
$("composer").addEventListener("submit", (e) => {
  e.preventDefault();
  sendBody(input.value.trim(), true);
});
$("stkBtn").addEventListener("click", () => togglePicker());
input.addEventListener("focus", () => togglePicker(false));

/* ---------- 设置 ---------- */
function showSetup(msg) {
  stopPolling();
  $("baseInput").value = cfg.base;
  $("tokenInput").value = "";
  $("setupError").textContent = msg || "";
  $("setup").classList.add("show");
}
$("settingsBtn").addEventListener("click", () => showSetup());
$("saveSetup").addEventListener("click", () => {
  const base = $("baseInput").value.trim() || DEFAULT_BASE;
  const token = $("tokenInput").value.trim() || cfg.token;
  if (!token) { $("setupError").textContent = "令牌要填"; return; }
  cfg = { base, token };
  store.set("hc.base", base);
  store.set("hc.token", token);
  $("setup").classList.remove("show");
  start();
});

async function start() {
  setStatus("正在开门…");
  try {
    const r = await call("list_rooms");
    me = r.me;
    roomId = (r.rooms && r.rooms[0] && r.rooms[0].id) || "";
    serverRoomName = (r.rooms && r.rooms[0] && r.rooms[0].name) || "我们家";
    paintTitle();
    lastId = null;
    await refresh(true);
    startPolling();
    loadStickers();
  } catch (e) {
    if (e.auth) showSetup("令牌不对，再看一眼");
    else setStatus("连不上：" + e.message);
  }
}

function applySize(n) {
  document.documentElement.style.setProperty("--fs", n + "px");
  document.querySelectorAll("#sizes button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.fs === String(n))));
}
applySize(store.get("hc.fs") || "15");
document.querySelectorAll("#sizes button").forEach((b) => b.addEventListener("click", () => {
  store.set("hc.fs", b.dataset.fs);
  applySize(b.dataset.fs);
}));
paintStatic();
paintTitle();
if (cfg.token) start(); else showSetup();
// 预演：网址后面加 ?celebrate 就能看撒花，不会记成已庆祝
if (/[?&]celebrate\b/.test(location.search)) setTimeout(() => celebrate(2000), 1200);
