/**
 * VV-Concierge 1-Line Embeddable AI Widget (V1.3 Zero-Flicker Mobile Edition)
 * 用法：<script src=".../concierge-widget.js" data-store="93_benjamin" data-api="https://..."></script>
 * 特性：
 * - 零重绘脏检查：2.5秒轮询无新消息时绝不触碰 DOM，彻底 0 频闪
 * - 方案 A 清爽视野：客户画像记忆专注在老板驾驶舱展示，游客聊天窗不堆内部黄色标签
 * - 防浏览器自动翻译篡改品牌与关键按钮（translate="no"）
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
  let lastMsgSig = "";
  let isSending = false;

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
        width: min(390px, calc(100vw - 24px)); height: min(580px, calc(100vh - 96px));
        background: #f8fafc; border: 1px solid #d8e1ec; border-radius: 20px;
        box-shadow: 0 18px 48px rgba(15,23,42,0.24); display: none; flex-direction: column; overflow: hidden;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Malgun Gothic", sans-serif;
      }
      .vv-panel.open { display: flex; }
      .vv-head {
        background: ${theme.primary}; color: #fff; padding: 12px 14px;
        display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-shrink: 0;
      }
      .vv-head-title { font-size: 14px; font-weight: 800; }
      .vv-head-sub { font-size: 11px; opacity: 0.85; margin-top: 2px; }
      .vv-tier-pill {
        font-size: 10px; font-weight: 800; padding: 2px 7px; border-radius: 999px;
        background: rgba(255,255,255,0.18); color: #fff; text-transform: uppercase;
      }
      .vv-close { background: rgba(255,255,255,0.16); border: none; color: #fff; width: 28px; height: 28px; border-radius: 50%; cursor: pointer; font-size: 14px; flex-shrink: 0; }
      .vv-quick {
        background: #fff; border-bottom: 1px solid #e2e8f0; padding: 8px 10px;
        display: flex; gap: 6px; overflow-x: auto; flex-shrink: 0;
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
        max-width: 88%; padding: 9px 12px; border-radius: 14px; font-size: 13px; line-height: 1.5; white-space: pre-line; word-break: break-word;
      }
      .vv-msg-ai { align-self: flex-start; background: #fff; border: 1px solid #e2e8f0; color: #0f172a; border-bottom-left-radius: 4px; }
      .vv-msg-user { align-self: flex-end; background: ${theme.primary}; color: #fff; border-bottom-right-radius: 4px; }
      .vv-msg-owner {
        align-self: flex-start; background: #ecfdf5; border: 1.5px solid #22c55e; color: #14532d; border-bottom-left-radius: 4px;
      }
      .vv-owner-badge { display: inline-block; font-size: 10.5px; font-weight: 800; background: #16a34a; color: #fff; padding: 2px 7px; border-radius: 6px; margin-bottom: 5px; }
      .vv-typing { align-self: flex-start; font-size: 12px; color: #64748b; padding: 4px 8px; }
      .vv-pro-tools {
        background: #f1f5f9; border-top: 1px solid #e2e8f0; padding: 7px 10px;
        display: none; gap: 6px; align-items: center; justify-content: space-between; flex-shrink: 0;
      }
      .vv-pro-tools.show { display: flex; }
      .vv-gps-btn {
        border: 1px solid #0284c7; background: #e0f2fe; color: #0369a1;
        border-radius: 8px; padding: 5px 10px; font-size: 11.5px; font-weight: 800; cursor: pointer;
      }
      .vv-rev-link { font-size: 11.5px; font-weight: 700; color: ${theme.primary}; text-decoration: none; }
      .vv-bar {
        display: flex; gap: 6px; padding: 9px 10px; background: #fff; border-top: 1px solid #e2e8f0; flex-shrink: 0;
      }
      .vv-bar input {
        flex: 1; border: 1px solid #cbd5e1; border-radius: 999px; padding: 8px 12px; font-size: 13px; outline: none; min-width: 0;
      }
      .vv-bar button {
        border: none; background: ${theme.accent}; color: #fff; border-radius: 999px; padding: 0 15px; font-size: 12.5px; font-weight: 800; cursor: pointer; flex-shrink: 0;
      }
      .vv-bar button:disabled { opacity: 0.6; cursor: default; }
    `;
    document.head.appendChild(style);
  }

  function renderMessages(list) {
    const box = document.getElementById("vv-msgs");
    if (!box) return;
    const sig = list.length ? `${list.length}:${list[list.length - 1].id || ""}` : "empty";
    if (sig === lastMsgSig) return; // 无变化绝不重绘 DOM，彻底 0 频闪！
    lastMsgSig = sig;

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
        div.innerHTML = `<div class="vv-owner-badge notranslate" translate="no">${m.badge || "✅ Owner Confirmed"}</div><div></div>`;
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
    if (isSending) return;
    const input = document.getElementById("vv-input");
    const sendBtn = document.getElementById("vv-send");
    const msg = (text !== undefined ? text : input.value).trim();
    if (!msg && !gpsPin) return;
    if (text === undefined) input.value = "";

    isSending = true;
    sendBtn.disabled = true;

    const box = document.getElementById("vv-msgs");
    const temp = document.createElement("div");
    temp.className = "vv-msg vv-msg-user";
    temp.textContent = msg || `📍 GPS Pin (${gpsPin.lat.toFixed(4)}, ${gpsPin.lng.toFixed(4)})`;
    box.appendChild(temp);

    const typing = document.createElement("div");
    typing.className = "vv-typing";
    typing.id = "vv-typing";
    typing.textContent = "AI is replying...";
    box.appendChild(typing);
    box.scrollTop = box.scrollHeight;

    try {
      await fetch(`${apiBase}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ store_id: storeId, session_id: sessionId, message: msg, gps_pin: gpsPin })
      });
      lastMsgSig = ""; // 允许刷新拉回最新回复
      await pollNow();
    } catch (e) {
      const tEl = document.getElementById("vv-typing");
      if (tEl) tEl.remove();
      const err = document.createElement("div");
      err.className = "vv-msg vv-msg-ai";
      err.textContent = "Network busy — please try again or tap WhatsApp directly.";
      box.appendChild(err);
    } finally {
      isSending = false;
      sendBtn.disabled = false;
    }
  }

  async function pollNow() {
    if (isSending) return;
    try {
      const resp = await fetch(`${apiBase}/api/poll?store_id=${encodeURIComponent(storeId)}&session_id=${encodeURIComponent(sessionId)}`);
      const data = await resp.json();
      if (Array.isArray(data.messages)) {
        renderMessages(data.messages);
      }
    } catch (_) {}
  }

  function sendGpsPin() {
    if (!navigator.geolocation) {
      sendMessage("📍 I'm at Vang Vieng Railway Station (Demo GPS Pin) — please pick me up here!", { lat: 18.9234, lng: 102.4478 });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      pos => {
        sendMessage("📍 I just shared my live GPS pickup location!", { lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        sendMessage("📍 [Demo Pin · Vang Vieng Railway Station] Please pick me up at this location!", { lat: 18.9234, lng: 102.4478 });
      },
      { timeout: 4000 }
    );
  }

  function buildUI() {
    const fab = document.createElement("button");
    fab.className = "vv-fab notranslate";
    fab.setAttribute("translate", "no");
    fab.id = "vv-fab";
    fab.innerHTML = `<span class="vv-dot"></span><span>24h AI Concierge</span>`;

    const panel = document.createElement("div");
    panel.className = "vv-panel" + (autoOpen ? " open" : "");
    panel.id = "vv-panel";
    panel.innerHTML = `
      <div class="vv-head notranslate" translate="no">
        <div>
          <div class="vv-head-title">${storeData.name} <span class="vv-tier-pill">${effectiveTier}</span></div>
          <div class="vv-head-sub">24/7 AI · EN / 中文 / 한국어 / ไทย / ລາວ</div>
        </div>
        <button class="vv-close" id="vv-close">✕</button>
      </div>
      <div class="vv-quick notranslate" translate="no" id="vv-quick"></div>
      <div class="vv-msgs" id="vv-msgs"></div>
      <div class="vv-pro-tools notranslate" translate="no" id="vv-pro-tools">
        <button class="vv-gps-btn" id="vv-gps-btn">📍 Send GPS Pin / 发送定位</button>
        <a class="vv-rev-link" href="${storeData.kb?.google_review_url || "#"}" target="_blank">⭐ Google Review</a>
      </div>
      <div class="vv-bar notranslate" translate="no">
        <input id="vv-input" type="text" placeholder="Type in EN / 中文 / 한국어 / ไทย / ລາວ..." />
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
    setInterval(pollNow, 2500);
  }

  async function init() {
    try {
      const resp = await fetch(`${apiBase}/api/store/${encodeURIComponent(storeId)}`);
      const data = await resp.json();
      if (!data.store) return;
      storeData = data.store;
      capabilities = data.capabilities || {};
      effectiveTier = data.effectiveTier || "basic";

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
