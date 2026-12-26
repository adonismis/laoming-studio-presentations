"use strict";

const main = document.querySelector("main");
const status = document.querySelector("#status");
let activeRequest;
let viewer;

async function openPresentation() {
  activeRequest?.abort();
  viewer?.remove();
  main.hidden = false;

  const shareKey = new URLSearchParams(location.hash.slice(1)).get("key");
  if (!/^[A-Za-z0-9_-]{43}$/.test(shareKey)) {
    status.textContent = "請使用完整的簡報分享連結。";
    return;
  }
  if (!globalThis.crypto?.subtle) {
    status.textContent = "請使用支援加密的瀏覽器，並以 HTTPS 開啟簡報。";
    return;
  }

  const request = new AbortController();
  activeRequest = request;
  status.textContent = "正在開啟簡報…";

  try {
    const response = await fetch("presentation-link.enc", { signal: request.signal });
    if (!response.ok) throw new Error("Unable to load presentation");
    const payload = new Uint8Array(await response.arrayBuffer());
    if (payload.length <= 28) throw new Error("Incomplete presentation");

    const keyBytes = Uint8Array.from(
      atob(shareKey.replace(/-/g, "+").replace(/_/g, "/")),
      character => character.charCodeAt(0)
    );
    const key = await crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["decrypt"]);
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: payload.subarray(0, 12) },
      key, payload.subarray(12)
    );
    if (request.signal.aborted) return;

    viewer = document.createElement("iframe");
    viewer.title = "校園報修需求討論";
    viewer.allowFullscreen = true;
    viewer.setAttribute("sandbox", "allow-scripts allow-downloads");
    viewer.srcdoc = new TextDecoder().decode(plaintext);
    viewer.addEventListener("load", () => viewer.focus(), { once: true });
    main.hidden = true;
    main.after(viewer);
  } catch (error) {
    if (request.signal.aborted) return;
    status.textContent = error.name === "OperationError"
      ? "無法開啟簡報。請確認你使用的是完整分享連結。"
      : "簡報載入失敗。請確認網路連線後重新整理。";
  }
}

openPresentation();
window.addEventListener("hashchange", openPresentation);
