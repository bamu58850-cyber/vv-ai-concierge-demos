/**
 * VV-Concierge 1-Line Embeddable AI Widget
 * 用法：<script src=".../concierge-widget.js" data-store="93_benjamin" data-api="http://127.0.0.1:8799"></script>
 * 自动遵循门店三档策略：basic(静默不弹窗) / standard(24h自由聊收单) / pro(+GPS精准定位 + 客户喜好记忆 + 邀好评)
 */
(function () {
  const scriptEl = document.currentScript;
  const storeId = (scriptEl && scriptEl.getAttribute("data-store")) || "93_benjamin";
  const apiBase = ((scriptEl && scriptEl.getAttribute("data-api")) || window.location.origin).replace(/\/$/, "");
  const autoOpen = (scriptEl && scriptEl.getAttribute("data-open")) === "1";

  const SESSION_KEY = `vv_concierge_sess_${storeId}`;
  let sessionId = localStorage.getItem(SESSION_KEY);
  if (!sessionId) {
    sessionId = "g_" + Math.random().toString(36).slice(2, 10);
    localStorage.setItem(SESSION_KEY, sessionId);
  }

  let storeData = null;
  let capabilities = {};
  let effectiveTier = "basic";
  let lastMsgCount = 0;
  let pollTimer = null;

  function injectStyles(theme) {
    const style = document.createElement("style");
    style.id = "vv-concierge-style";
    style.textContent = `
      .vv-fab {
        position: fixed; right: 16px; bottom: 16px; z-index: 9998;
        background: ${theme.primary}; color: #fff; border: none; border-radius: 999px;
        padding: 12px 17px; font: 800 13.5px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        display: flex; align-items: center; gap: 8px; cursor: pointer;
        box-shadow: 0 12px 28px rgba(15,23,42,0.28);
      }
      .vv-dot { width: 9px; height: 9px; border-radius: 50%; background: #4ade80; box-shadow: 0 0 0 4px rgba(74,222,128,0.28); }
      .vv-panel {
        position: fixed; right: 16px; bottom: 72px; z-index: 9999;
        width: min(390px, calc(100vw - 24px)); height: min(590px, calc(100vh - 96px));
        background: #f8fafc; border: 1px solid #d8e1ec; border-radius: 20px;
        box-shadow: 0 18px 48px rgba(15,23,42,0.24); display: none; flex-direction: column; overflow: hidden;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Malgun Gothic", sans-serif;
      }
      .vv-panel.open { display: flex; }
      .vv-head {
        background: ${theme.primary}; color: #fff; padding: 12px 14px;
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
      }
      .vv-head-title { font-size: 14px; font-weight: 800; }
      .vv-head-sub { font-size: 11px; opacity: 0.85; margin-top: 2px; }
      .vv-tier-pill {
        font-size: 10px; font-weight: 800; padding: 2px 7px; border-radius: 999px;
        background: rgba(255,255,255,0.18); color: #fff; text-transform: uppercase;
      }
      .vv-close { background: rgba(255,255,255,0.16); border: none; color: #fff; width: 28px; height: 28px; border-radius: 50%; cursor: pointer; font-size: 14px; }
      .vv-quick {
        background: #fff; border-bottom: 1px solid #e2e8f0; padding: 8px 10px;
        display: flex; gap: 6px; overflow-x: auto;
      }
      .vv-qbtn {
        border: 1px solid #cbd5e1; background: ${theme.tint}; color: ${theme.primary};
        border-radius: 999px; padding: 5px 10px; font-size: 11.5px; font-weight: 700;
        white-space: nowrap; cursor: pointer;
      }
      .vv-msgs {
        flex: 1; overflow-y: auto; padding: 12px; display: flex; flex-direction: column; gap: 9px;
      }
      .vv-msg {
        max-width: 86%; padding: 9px 12px; border-radius: 14px; font-size: 13px; line-height: 1.48; white-space: pre-line; word-break: break-word;
      }
      .vv-msg-ai { align-self: flex-start; background: #fff; border: 1px solid #e2e8f0; color: #0f172a; border-bottom-left-radius: 4px; }
      .vv-msg-user { align-self: flex-end; background: ${theme.primary}; color: #fff; border-bottom-right-radius: 4px; }
      .vv-msg-owner {
        align-self: flex-start; background: #ecfdf5; border: 1.5px solid #22c55e; color: #14532d; border-bottom-left-radius: 4px;
      }
      .vv-owner-badge { display: inline-block; font-size: 10.5px; font-weight: 800; background: #16a34a; color: #fff; padding: 2px 7px; border-radius: 6px; margin-bottom: 5px; }
      .vv-mem {
        background: #fffbeb; border-top: 1px solid #fde68a; padding: 6px 10px;
        font-size: 11px; color: #78350f; display: none; flex-wrap: wrap; gap: 5px; align-items: center;
      }
      .vv-mem.show { display: flex; }
      .vv-mpill { background: #fef3c7; padding: 2px 6px; border-radius: 5px; font-weight: 700; }
      .vv-pro-tools {
        background: #f1f5f9; border-top: 1px solid #e2e8f0; padding: 6px 10px;
        display: none; gap: 6px; align-items: center; justify-content: space-between;
      }
      .vv-pro-tools.show { display: flex; }
      .vv-gps-btn {
        border: 1px solid #0284c7; background: #e0f2fe; color: #0369a1;
        border-radius: 8px; padding: 5px 9px; font-size: 11.5px; font-weight: 800; cursor: pointer;
      }
      .vv-rev-link { font-size: 11px; font-weight: 700; color: ${theme.primary}; text-decoration: none; }
      .vv-bar {
        display: flex; gap: 6px; padding: 9px 10px; background: #fff; border-top: 1px solid #e2e8f0;
      }
      .vv-bar input {
        flex: 1; border: 1px solid #cbd5e1; border-radius: 999px; padding: 8px 12px; font-size: 13px; outline: none;
      }
      .vv-bar button {
        border: none; background: ${theme.accent}; color: #fff; border-radius: 999px; padding: 0 14px; font-size: 12.5px; font-weight: 800; cursor: pointer;
      }
    `;
    document.head.appendChild(style);
  }

  function renderMemory(mem) {
    const el = document.getElementById("vv-mem");
    if (!el || !capabilities.guest_memory_prefs || !mem) return;
    const pills = [];
    if (mem.party_profile) pills.push(`👥 ${mem.party_profile}`);
    if (mem.arrival_time) pills.push(`🕒 ${mem.arrival_time}`);
    if (mem.next_destination) pills.push(`🚄 下一站: ${mem.next_destination}`);
    if (mem.gps_pin) pills.push(`📍 GPS已发`);
    if (mem.preferences && mem.preferences.length) pills.push(`💡 ${mem.preferences.slice(0, 2).join("/")}`);
    if (!pills.length) return;
    el.innerHTML = `<b>🧠 尊享画像:</b> ` + pills.map(p => `<span class="vv-mpill">${p}</span>`).join("");
    el.classList.add("show");
  }

  function renderMessages(list) {
    const box = document.getElementById("vv-msgs");
    if (!box) return;
    box.innerHTML = "";
    if (!list.length) {
      const w = document.createElement("div");
      w.className = "vv-msg vv-msg-ai";
      w.textContent = `Hi! Welcome to ${storeData.name}.\nAsk anything 24/7 in English, 中文, 한국어, ไทย, or ລາວ — I'll collect your details and confirm straight with the owner!`;
      box.appendChild(w);
      return;
    }
    list.forEach(m => {
      const div = document.createElement("div");
      if (m.role === "user") {
        div.className = "vv-msg vv-msg-user";
        div.textContent = m.text;
      } else if (m.role === "owner_confirmed") {
        div.className = "vv-msg vv-msg-owner";
        div.innerHTML = `<div class="vv-owner-badge">${m.badge || "✅ Owner Confirmed"}</div><div></div>`;
        div.lastChild.textContent = m.text;
      } else {
        div.className = "vv-msg vv-msg-ai";
        div.textContent = m.text;
      }
      box.appendChild(div);
    });
    box.scrollTop = box.scrollHeight;
  }

  async function sendMessage(text, gpsPin = null) {
    const input = document.getElementById("vv-input");
    const msg = (text !== undefined ? text : input.value).trim();
    if (!msg && !gpsPin) return;
    if (text === undefined) input.value = "";

    const box = document.getElementById("vv-msgs");
    const temp = document.createElement("div");
    temp.className = "vv-msg vv-msg-user";
    temp.textContent = msg || `📍 Live GPS Pin (${gpsPin.lat.toFixed(4)}, ${gpsPin.lng.toFixed(4)})`;
    box.appendChild(temp);
    box.scrollTop = box.scrollHeight;

    try {
      const resp = await fetch(`${apiBase}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ store_id: storeId, session_id: sessionId, message: msg, gps_pin: gpsPin })
      });
      const data = await resp.json();
      await pollNow();
      if (data.memory) renderMemory(data.memory);
    } catch (e) {
      const err = document.createElement("div");
      err.className = "vv-msg vv-msg-ai";
      err.textContent = "Connection busy — please try WhatsApp directly.";
      box.appendChild(err);
    }
  }

  async function pollNow() {
    try {
      const resp = await fetch(`${apiBase}/api/poll?store_id=${encodeURIComponent(storeId)}&session_id=${encodeURIComponent(sessionId)}`);
      const data = await resp.json();
      if (Array.isArray(data.messages) && data.messages.length !== lastMsgCount) {
        lastMsgCount = data.messages.length;
        renderMessages(data.messages);
      }
      if (data.memory) renderMemory(data.memory);
    } catch (_) {}
  }

  function sendGpsPin() {
    if (!navigator.geolocation) {
      // 桌面无 GPS 时自动用万荣高铁站坐标做演示
      sendMessage("这是我的当前位置，麻烦司机来这里接我！", { lat: 18.9234, lng: 102.4478 });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      pos => {
        sendMessage("📍 I just shared my live GPS pickup pin!", { lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        // 若浏览器拒绝权限，使用万荣高铁站精准坐标完成沙盒体验
        sendMessage("📍 [Demo Pin · Vang Vieng Railway Station] 我在这里等车，请接站！", { lat: 18.9234, lng: 102.4478 });
      },
      { timeout: 4000 }
    );
  }

  function buildUI() {
    const fab = document.createElement("button");
    fab.className = "vv-fab";
    fab.id = "vv-fab";
    fab.innerHTML = `<span class="vv-dot"></span><span>24h AI Concierge</span>`;

    const panel = document.createElement("div");
    panel.className = "vv-panel" + (autoOpen ? " open" : "");
    panel.id = "vv-panel";
    panel.innerHTML = `
      <div class="vv-head">
        <div>
          <div class="vv-head-title">${storeData.name} <span class="vv-tier-pill">${effectiveTier}</span></div>
          <div class="vv-head-sub">24/7 AI · EN / 中文 / 한국어 / ไทย / ລາວ</div>
        </div>
        <button class="vv-close" id="vv-close">✕</button>
      </div>
      <div class="vv-quick" id="vv-quick"></div>
      <div class="vv-msgs" id="vv-msgs"></div>
      <div class="vv-mem" id="vv-mem"></div>
      <div class="vv-pro-tools" id="vv-pro-tools">
        <button class="vv-gps-btn" id="vv-gps-btn">📍 发送我的GPS定位 / Send GPS Pin</button>
        <a class="vv-rev-link" href="${storeData.kb?.google_review_url || "#"}" target="_blank">⭐ Google Review</a>
      </div>
      <div class="vv-bar">
        <input id="vv-input" type="text" placeholder="Type in CN / EN / KR / TH / LO..." />
        <button id="vv-send">Send</button>
      </div>
    `;

    document.body.appendChild(fab);
    document.body.appendChild(panel);

    fab.onclick = () => panel.classList.toggle("open");
    document.getElementById("vv-close").onclick = () => panel.classList.remove("open");
    document.getElementById("vv-send").onclick = () => sendMessage();
    document.getElementById("vv-input").addEventListener("keydown", e => { if (e.key === "Enter") sendMessage(); });

    if (capabilities.guest_gps_pin) {
      document.getElementById("vv-pro-tools").classList.add("show");
      document.getElementById("vv-gps-btn").onclick = sendGpsPin;
    }

    const qEl = document.getElementById("vv-quick");
    (storeData.quick_prompts || []).forEach(q => {
      const b = document.createElement("button");
      b.className = "vv-qbtn";
      b.textContent = q.label;
      b.onclick = () => sendMessage(q.text);
      qEl.appendChild(b);
    });

    renderMessages([]);
    pollNow();
    pollTimer = setInterval(pollNow, 2500);
  }

  async function init() {
    try {
      const resp = await fetch(`${apiBase}/api/store/${encodeURIComponent(storeId)}`);
      const data = await resp.json();
      if (!data.store) return;
      storeData = data.store;
      capabilities = data.capabilities || {};
      effectiveTier = data.effectiveTier || "basic";

      // ① 基础款静默不弹 AI 浮窗（保证到期自动优雅降级回免费静态站！）
      if (!capabilities.ai_chat) {
        console.info(`[VV-Concierge] ${storeId} is on Basic tier — AI widget gracefully hidden.`);
        return;
      }
      injectStyles(storeData.theme || { primary: "#0F2942", accent: "#16A34A", tint: "#E0F2FE" });
      buildUI();
    } catch (e) {
      console.warn("[VV-Concierge] Init failed:", e);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
