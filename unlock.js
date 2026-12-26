"use strict";

const form = document.querySelector("form");
const password = document.querySelector("#password");
const button = form.querySelector("button");
const status = document.querySelector("#status");
const readShareKey = () => new URLSearchParams(location.hash.slice(1)).get("key");

function updateUnlockForm() {
  form.hidden = true;
  if (!/^[A-Za-z0-9_-]{43}$/.test(readShareKey())) {
    status.textContent = "請使用完整的簡報分享連結。";
    return;
  }
  if (globalThis.crypto?.subtle) {
    form.hidden = false;
    status.textContent = "";
  } else {
    status.textContent = "請使用支援加密的瀏覽器，並以 HTTPS 開啟簡報。";
  }
}
updateUnlockForm();
window.addEventListener("hashchange", updateUnlockForm);

let payload;
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const shareKey = readShareKey();
  button.disabled = true;
  status.textContent = "正在解鎖簡報…";

  try {
    if (!payload) {
      const response = await fetch("presentation.enc");
      if (!response.ok) throw new Error("Unable to load presentation");
      payload = new Uint8Array(await response.arrayBuffer());
      if (payload.length <= 44) {
        payload = undefined;
        throw new Error("Incomplete presentation");
      }
    }

    const material = await crypto.subtle.importKey(
      "raw", new TextEncoder().encode(shareKey + ":" + password.value),
      "PBKDF2", false, ["deriveKey"]
    );
    const key = await crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: payload.subarray(0, 16), iterations: 600000, hash: "SHA-256" },
      material, { name: "AES-GCM", length: 256 }, false, ["decrypt"]
    );
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: payload.subarray(16, 28) },
      key, payload.subarray(28)
    );

    const viewer = document.createElement("iframe");
    viewer.title = "校園報修需求討論";
    viewer.allowFullscreen = true;
    viewer.setAttribute("sandbox", "allow-scripts allow-downloads");
    viewer.srcdoc = new TextDecoder().decode(plaintext);
    document.querySelector("main").replaceWith(viewer);
    viewer.addEventListener("load", () => viewer.focus(), { once: true });
  } catch (error) {
    const incorrectPassword = error.name === "OperationError";
    status.textContent = incorrectPassword
      ? "無法解鎖。請確認密碼與分享連結後再試一次。"
      : "簡報載入失敗。請確認網路連線後再試一次。";
    password.focus();
    if (incorrectPassword) password.select();
  } finally {
    button.disabled = false;
  }
});
