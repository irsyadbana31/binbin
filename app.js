(() => {
  "use strict";

  const CORNERS = ["tl", "tr", "bl", "br"];
  const CORNER_LABELS = {
    tl: "Kiri Atas",
    tr: "Kanan Atas",
    bl: "Kiri Bawah",
    br: "Kanan Bawah"
  };

  const state = {
    stage: "capture", // "capture" | "compose"
    inputMode: "camera", // "camera" | "gallery"
    step: "rear", // "rear" | "front"
    retakeOnly: false,
    facingMode: "environment",
    autoSelfieTimer: true,
    stream: null,
    countdownId: null,
    rearCanvas: null,
    frontCanvas: null,
    swapped: false,
    pipCorner: "tl",
    caption: "",
    captionPosition: "footer", // "footer" | "overlay"
    showTimestamp: true,
    capturedAt: null,
    deferredInstallPrompt: null
  };

  // DOM refs
  const el = {
    stepPill: document.getElementById("step-pill"),
    installBtn: document.getElementById("install-btn"),
    modeToggleBtn: document.getElementById("mode-toggle-btn"),
    captureStage: document.getElementById("capture-stage"),
    composeStage: document.getElementById("compose-stage"),
    cameraView: document.getElementById("camera-view"),
    galleryView: document.getElementById("gallery-view"),
    video: document.getElementById("camera-video"),
    shutterFlash: document.getElementById("shutter-flash"),
    countdownOverlay: document.getElementById("countdown-overlay"),
    countdownNumber: document.getElementById("countdown-number"),
    rearChip: document.getElementById("rear-chip"),
    rearChipImg: document.getElementById("rear-chip-img"),
    retakeRearChipBtn: document.getElementById("retake-rear-chip-btn"),
    cameraLoading: document.getElementById("camera-loading"),
    cameraError: document.getElementById("camera-error"),
    cameraErrorTitle: document.getElementById("camera-error-title"),
    cameraErrorDesc: document.getElementById("camera-error-desc"),
    retryCameraBtn: document.getElementById("retry-camera-btn"),
    fallbackGalleryBtn: document.getElementById("fallback-gallery-btn"),
    timerToggleBtn: document.getElementById("timer-toggle-btn"),
    timerStateText: document.getElementById("timer-state-text"),
    shutterBtn: document.getElementById("shutter-btn"),
    flipCameraBtn: document.getElementById("flip-camera-btn"),
    facingLabel: document.getElementById("facing-label"),
    rearFileInput: document.getElementById("rear-file-input"),
    frontFileInput: document.getElementById("front-file-input"),
    rearSlotPreview: document.getElementById("rear-slot-preview"),
    frontSlotPreview: document.getElementById("front-slot-preview"),
    rearSlotImg: document.getElementById("rear-slot-img"),
    frontSlotImg: document.getElementById("front-slot-img"),
    proceedComposeBtn: document.getElementById("proceed-compose-btn"),
    canvasSwapBtn: document.getElementById("canvas-swap-btn"),
    canvas: document.getElementById("card-canvas"),
    swapBtn: document.getElementById("swap-btn"),
    cornerBtn: document.getElementById("corner-btn"),
    retakeRearBtn: document.getElementById("retake-rear-btn"),
    retakeFrontBtn: document.getElementById("retake-front-btn"),
    captionInput: document.getElementById("caption-input"),
    charCount: document.getElementById("char-count"),
    posFooterBtn: document.getElementById("pos-footer-btn"),
    posOverlayBtn: document.getElementById("pos-overlay-btn"),
    timestampToggleBtn: document.getElementById("timestamp-toggle-btn"),
    saveBtn: document.getElementById("save-btn"),
    copyBtn: document.getElementById("copy-btn"),
    shareBtn: document.getElementById("share-btn"),
    resetBtn: document.getElementById("reset-btn"),
    actionStatus: document.getElementById("action-status")
  };

  function setStatus(message, isError = false) {
    el.actionStatus.textContent = message;
    el.actionStatus.classList.toggle("is-error", isError);
  }

  function clearCountdown() {
    if (state.countdownId !== null) {
      clearInterval(state.countdownId);
      state.countdownId = null;
    }
    el.countdownOverlay.hidden = true;
  }

  function stopCamera() {
    clearCountdown();
    if (state.stream) {
      state.stream.getTracks().forEach((track) => track.stop());
      state.stream = null;
    }
    el.video.srcObject = null;
  }

  function updateHeaderPill() {
    if (state.stage === "compose") {
      el.stepPill.textContent = "Edit & Kirim";
      return;
    }
    if (state.inputMode === "gallery") {
      el.stepPill.textContent = "Pilih Galeri";
      return;
    }
    el.stepPill.textContent = state.step === "rear" ? "1/2 Belakang" : "2/2 Selfie";
  }

  async function startCamera(facingMode) {
    clearCountdown();
    stopCamera();
    state.facingMode = facingMode;
    el.facingLabel.textContent = facingMode === "environment" ? "Belakang" : "Depan";
    el.video.classList.toggle("is-mirrored", facingMode === "user");

    el.cameraError.hidden = true;
    el.cameraLoading.hidden = false;
    el.shutterBtn.disabled = true;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      el.cameraLoading.hidden = true;
      el.cameraErrorTitle.textContent = "Kamera tidak didukung di browser ini";
      el.cameraErrorDesc.textContent = "Buka lewat Chrome/Safari terbaru dengan HTTPS, atau pakai tombol Pilih dari Galeri.";
      el.cameraError.hidden = false;
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1600 },
          height: { ideal: 2000 }
        },
        audio: false
      });

      if (state.stage !== "capture" || state.inputMode !== "camera") {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      state.stream = stream;
      el.video.srcObject = stream;
      await el.video.play();

      el.cameraLoading.hidden = true;
      el.shutterBtn.disabled = false;
    } catch (err) {
      el.cameraLoading.hidden = true;
      if (err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError")) {
        el.cameraErrorTitle.textContent = "Izin kamera ditolak";
        el.cameraErrorDesc.textContent = "Izinkan akses kamera di pengaturan browser, lalu ketuk Coba Lagi atau gunakan Galeri.";
      } else {
        el.cameraErrorTitle.textContent = "Kamera tidak bisa dibuka";
        el.cameraErrorDesc.textContent = "Periksa apakah kamera sedang dipakai aplikasi lain, atau pilih foto dari Galeri.";
      }
      el.cameraError.hidden = false;
    }
  }

  function triggerShutterFlash() {
    el.shutterFlash.classList.add("is-flashing");
    requestAnimationFrame(() => {
      setTimeout(() => {
        el.shutterFlash.classList.remove("is-flashing");
      }, 60);
    });
  }

  function cropToPortraitCanvas(source, sourceWidth, sourceHeight, mirrorHorizontal) {
    const targetW = 1200;
    const targetH = 1600;
    const targetRatio = targetW / targetH;
    const srcRatio = sourceWidth / sourceHeight;

    let sx = 0;
    let sy = 0;
    let sw = sourceWidth;
    let sh = sourceHeight;

    if (srcRatio > targetRatio) {
      sw = Math.round(sourceHeight * targetRatio);
      sx = Math.round((sourceWidth - sw) / 2);
    } else if (srcRatio < targetRatio) {
      sh = Math.round(sourceWidth / targetRatio);
      sy = Math.round((sourceHeight - sh) / 2);
    }

    const out = document.createElement("canvas");
    out.width = targetW;
    out.height = targetH;
    const ctx = out.getContext("2d");

    if (mirrorHorizontal) {
      ctx.translate(targetW, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, targetW, targetH);
    return out;
  }

  function updateGallerySlotUI() {
    if (state.rearCanvas) {
      el.rearSlotImg.src = state.rearCanvas.toDataURL("image/jpeg", 0.7);
      el.rearSlotImg.hidden = false;
      el.rearSlotPreview.classList.add("has-image");
      el.rearSlotPreview.querySelector(".slot-empty-label").hidden = true;
    } else {
      el.rearSlotImg.hidden = true;
      el.rearSlotPreview.classList.remove("has-image");
      el.rearSlotPreview.querySelector(".slot-empty-label").hidden = false;
    }

    if (state.frontCanvas) {
      el.frontSlotImg.src = state.frontCanvas.toDataURL("image/jpeg", 0.7);
      el.frontSlotImg.hidden = false;
      el.frontSlotPreview.classList.add("has-image");
      el.frontSlotPreview.querySelector(".slot-empty-label").hidden = true;
    } else {
      el.frontSlotImg.hidden = true;
      el.frontSlotPreview.classList.remove("has-image");
      el.frontSlotPreview.querySelector(".slot-empty-label").hidden = false;
    }

    el.proceedComposeBtn.disabled = !(state.rearCanvas && state.frontCanvas);
  }

  function enterComposeStage() {
    stopCamera();
    state.stage = "compose";
    state.retakeOnly = false;
    if (!state.capturedAt) {
      state.capturedAt = new Date();
    }
    el.captureStage.hidden = true;
    el.composeStage.hidden = false;
    updateHeaderPill();
    updateGallerySlotUI();
    renderCard();
    setStatus("");
  }

  function runSelfieCountdown() {
    clearCountdown();
    let remaining = 2;
    el.countdownNumber.textContent = String(remaining);
    el.countdownOverlay.hidden = false;

    state.countdownId = setInterval(() => {
      remaining -= 1;
      if (remaining > 0) {
        el.countdownNumber.textContent = String(remaining);
      } else {
        clearCountdown();
        captureCurrentVideo();
      }
    }, 1000);
  }

  async function captureCurrentVideo() {
    if (!el.video.videoWidth || !el.video.videoHeight) return;

    triggerShutterFlash();
    const isMirrored = state.facingMode === "user";
    const snapped = cropToPortraitCanvas(
      el.video,
      el.video.videoWidth,
      el.video.videoHeight,
      isMirrored
    );

    if (state.step === "rear") {
      state.rearCanvas = snapped;
      state.capturedAt = new Date();
      if (state.retakeOnly && state.frontCanvas) {
        enterComposeStage();
        return;
      }
      el.rearChipImg.src = snapped.toDataURL("image/jpeg", 0.75);
      el.rearChip.hidden = false;
      state.step = "front";
      updateHeaderPill();
      await startCamera("user");
      if (state.autoSelfieTimer && state.stream && state.stage === "capture") {
        runSelfieCountdown();
      }
    } else {
      state.frontCanvas = snapped;
      if (!state.capturedAt) state.capturedAt = new Date();
      enterComposeStage();
    }
  }

  function switchInputMode(mode) {
    state.inputMode = mode;
    const isGallery = mode === "gallery";
    el.cameraView.hidden = isGallery;
    el.galleryView.hidden = !isGallery;
    el.modeToggleBtn.setAttribute("aria-pressed", String(isGallery));
    el.modeToggleBtn.textContent = isGallery ? "Kamera" : "Galeri";
    updateHeaderPill();

    if (isGallery) {
      stopCamera();
      updateGallerySlotUI();
    } else {
      startCamera(state.step === "rear" ? "environment" : "user");
    }
  }

  function loadImageFile(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Gagal membaca file gambar."));
      };
      img.src = url;
    });
  }

  async function handleSlotFileChange(slot, file) {
    if (!file) return;
    try {
      const img = await loadImageFile(file);
      const cropped = cropToPortraitCanvas(img, img.naturalWidth, img.naturalHeight, false);
      if (slot === "rear") {
        state.rearCanvas = cropped;
      } else {
        state.frontCanvas = cropped;
      }
      state.capturedAt = new Date();
      updateGallerySlotUI();
    } catch {
      setStatus("File gambar tidak bisa dibuka. Coba pilih foto lain.", true);
    }
  }

  function drawRoundedRectPath(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function wrapTextLines(ctx, text, maxWidth) {
    const trimmed = text.trim();
    if (!trimmed) return [];
    const paragraphs = trimmed.split(/\n/);
    const lines = [];

    for (const para of paragraphs) {
      if (!para.trim()) {
        lines.push("");
        continue;
      }
      const words = para.split(/\s+/);
      let current = "";
      for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (ctx.measureText(candidate).width <= maxWidth) {
          current = candidate;
        } else {
          if (current) lines.push(current);
          // Break single extra-long word if needed
          if (ctx.measureText(word).width > maxWidth) {
            let chunk = "";
            for (const ch of word) {
              if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
                lines.push(chunk);
                chunk = ch;
              } else {
                chunk += ch;
              }
            }
            current = chunk;
          } else {
            current = word;
          }
        }
      }
      if (current) lines.push(current);
    }
    return lines;
  }

  function formatTimestamp(date) {
    const d = date || new Date();
    const hours = String(d.getHours()).padStart(2, "0");
    const mins = String(d.getMinutes()).padStart(2, "0");
    const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    return `${hours}:${mins} · ${d.getDate()} ${months[d.getMonth()]}`;
  }

  function renderCard() {
    if (!state.rearCanvas || !state.frontCanvas) return;

    const mainImg = state.swapped ? state.frontCanvas : state.rearCanvas;
    const pipImg = state.swapped ? state.rearCanvas : state.frontCanvas;
    const ctx = el.canvas.getContext("2d");

    const W = 1200;
    const pad = 24;
    const photoX = pad;
    const photoY = pad;
    const photoW = W - pad * 2; // 1152
    const photoH = Math.round((photoW * 4) / 3); // 1536
    const photoRadius = 28;

    ctx.font = '500 38px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
    const captionLines = wrapTextLines(ctx, state.caption, W - 96);
    const hasCaption = captionLines.length > 0;

    let totalH = 1600;
    if (state.captionPosition === "footer") {
      const lineHeight = 52;
      const captionBlockH = hasCaption ? captionLines.length * lineHeight + 22 : 0;
      const metaH = state.showTimestamp || !hasCaption ? 48 : 16;
      const footerH = 26 + captionBlockH + metaH + 28;
      totalH = Math.max(1740, photoY + photoH + footerH);
    }

    el.canvas.width = W;
    el.canvas.height = totalH;

    // Base background #0E0E10
    ctx.fillStyle = "#0E0E10";
    ctx.fillRect(0, 0, W, totalH);

    // Main photo
    ctx.save();
    drawRoundedRectPath(ctx, photoX, photoY, photoW, photoH, photoRadius);
    ctx.clip();
    ctx.drawImage(mainImg, photoX, photoY, photoW, photoH);

    // Overlay gradient scrim if caption is on photo
    if (state.captionPosition === "overlay" && (hasCaption || state.showTimestamp)) {
      const scrimH = 240 + captionLines.length * 52;
      const grad = ctx.createLinearGradient(0, photoY + photoH - scrimH, 0, photoY + photoH);
      grad.addColorStop(0, "rgba(14, 14, 16, 0)");
      grad.addColorStop(0.55, "rgba(14, 14, 16, 0.72)");
      grad.addColorStop(1, "rgba(14, 14, 16, 0.92)");
      ctx.fillStyle = grad;
      ctx.fillRect(photoX, photoY + photoH - scrimH, photoW, scrimH);
    }
    ctx.restore();

    // PiP inset
    const pipW = 340;
    const pipH = Math.round((pipW * 4) / 3); // 453
    const pipMargin = 28;
    const pipX = state.pipCorner.includes("l")
      ? photoX + pipMargin
      : photoX + photoW - pipW - pipMargin;
    const pipY = state.pipCorner.includes("t")
      ? photoY + pipMargin
      : photoY + photoH - pipH - pipMargin;

    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    drawRoundedRectPath(ctx, pipX - 6, pipY - 6, pipW + 12, pipH + 12, 24);
    ctx.fillStyle = "#0E0E10";
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRectPath(ctx, pipX, pipY, pipW, pipH, 18);
    ctx.clip();
    ctx.drawImage(pipImg, pipX, pipY, pipW, pipH);
    ctx.restore();

    // Text rendering
    const textX = 48;
    if (state.captionPosition === "footer") {
      let cursorY = photoY + photoH + 62;
      if (hasCaption) {
        ctx.font = '500 38px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.fillStyle = "#F4F3EF";
        for (const line of captionLines) {
          ctx.fillText(line, textX, cursorY);
          cursorY += 52;
        }
        cursorY += 14;
      }

      if (state.showTimestamp) {
        ctx.font = '500 26px "IBM Plex Mono", monospace';
        ctx.fillStyle = "#A8A69F";
        ctx.fillText(formatTimestamp(state.capturedAt), textX, cursorY);

        ctx.textAlign = "right";
        ctx.fillStyle = "#F5A623";
        ctx.fillText("binbin", W - 48, cursorY);
        ctx.textAlign = "left";
      }
    } else {
      // Overlay text inside bottom of photo
      let bottomY = photoY + photoH - 42;
      if (state.showTimestamp) {
        ctx.font = '500 26px "IBM Plex Mono", monospace';
        ctx.fillStyle = "#D4D2CA";
        ctx.fillText(formatTimestamp(state.capturedAt), textX, bottomY);

        ctx.textAlign = "right";
        ctx.fillStyle = "#F5A623";
        ctx.fillText("binbin", W - 48, bottomY);
        ctx.textAlign = "left";
        bottomY -= 46;
      }

      if (hasCaption) {
        ctx.font = '600 38px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.fillStyle = "#F4F3EF";
        const startY = bottomY - (captionLines.length - 1) * 52;
        captionLines.forEach((line, i) => {
          ctx.fillText(line, textX, startY + i * 52);
        });
      }
    }
  }

  function canvasToPngBlob() {
    return new Promise((resolve, reject) => {
      el.canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Gagal membuat file gambar."));
      }, "image/png");
    });
  }

  function buildFilename() {
    const d = state.capturedAt || new Date();
    const pad2 = (n) => String(n).padStart(2, "0");
    return `binbin-${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}.png`;
  }

  async function downloadCard() {
    try {
      const blob = await canvasToPngBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = buildFilename();
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus("Foto tersimpan. Cek galeri atau folder Download kamu.");
    } catch {
      setStatus("Gagal menyimpan foto.", true);
    }
  }

  async function copyCard() {
    if (!navigator.clipboard || typeof window.ClipboardItem === "undefined") {
      setStatus("Browser ini belum mendukung salin gambar langsung. Pakai Simpan ke Galeri.", true);
      return;
    }
    try {
      const blob = await canvasToPngBlob();
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      setStatus("Gambar disalin. Tinggal tempel (Paste) di WhatsApp atau LINE.");
    } catch {
      setStatus("Izin clipboard ditolak browser. Pakai Simpan ke Galeri atau Bagikan.", true);
    }
  }

  async function shareCard() {
    if (!navigator.share) return;
    try {
      const blob = await canvasToPngBlob();
      const file = new File([blob], buildFilename(), { type: "image/png" });
      await navigator.share({
        files: [file],
        title: "binbin"
      });
      setStatus("Selesai dibagikan.");
    } catch (err) {
      if (err && err.name !== "AbortError") {
        setStatus("Gagal membuka menu bagikan.", true);
      }
    }
  }

  function startRetake(slot, singleOnly) {
    state.stage = "capture";
    state.step = slot;
    state.retakeOnly = singleOnly;
    el.composeStage.hidden = true;
    el.captureStage.hidden = false;

    if (slot === "rear") {
      el.rearChip.hidden = true;
      if (!singleOnly) {
        state.frontCanvas = null;
      }
    } else if (state.rearCanvas) {
      el.rearChipImg.src = state.rearCanvas.toDataURL("image/jpeg", 0.75);
      el.rearChip.hidden = false;
    }

    if (state.inputMode === "gallery") {
      switchInputMode("gallery");
    } else {
      updateHeaderPill();
      startCamera(slot === "rear" ? "environment" : "user");
    }
  }

  function resetAll() {
    state.rearCanvas = null;
    state.frontCanvas = null;
    state.swapped = false;
    state.caption = "";
    state.capturedAt = null;
    el.captionInput.value = "";
    el.charCount.textContent = "0/140";
    el.rearFileInput.value = "";
    el.frontFileInput.value = "";
    setStatus("");
    startRetake("rear", false);
  }

  function bindEvents() {
    el.modeToggleBtn.addEventListener("click", () => {
      if (state.stage === "compose") {
        startRetake("rear", false);
      }
      switchInputMode(state.inputMode === "camera" ? "gallery" : "camera");
    });

    el.timerToggleBtn.addEventListener("click", () => {
      state.autoSelfieTimer = !state.autoSelfieTimer;
      el.timerToggleBtn.setAttribute("aria-pressed", String(state.autoSelfieTimer));
      el.timerStateText.textContent = state.autoSelfieTimer ? "Aktif" : "Mati";
    });

    el.shutterBtn.addEventListener("click", () => {
      if (state.countdownId !== null) return;
      captureCurrentVideo();
    });

    el.flipCameraBtn.addEventListener("click", () => {
      const nextFacing = state.facingMode === "environment" ? "user" : "environment";
      startCamera(nextFacing);
    });

    el.retakeRearChipBtn.addEventListener("click", () => {
      startRetake("rear", false);
    });

    el.retryCameraBtn.addEventListener("click", () => {
      startCamera(state.facingMode);
    });

    el.fallbackGalleryBtn.addEventListener("click", () => {
      switchInputMode("gallery");
    });

    el.rearFileInput.addEventListener("change", (e) => {
      handleSlotFileChange("rear", e.target.files[0]);
    });

    el.frontFileInput.addEventListener("change", (e) => {
      handleSlotFileChange("front", e.target.files[0]);
    });

    el.proceedComposeBtn.addEventListener("click", () => {
      if (state.rearCanvas && state.frontCanvas) {
        enterComposeStage();
      }
    });

    const toggleSwap = () => {
      state.swapped = !state.swapped;
      renderCard();
    };

    el.canvasSwapBtn.addEventListener("click", toggleSwap);
    el.swapBtn.addEventListener("click", toggleSwap);

    el.cornerBtn.addEventListener("click", () => {
      const idx = CORNERS.indexOf(state.pipCorner);
      state.pipCorner = CORNERS[(idx + 1) % CORNERS.length];
      el.cornerBtn.setAttribute("aria-label", `Posisi kotak: ${CORNER_LABELS[state.pipCorner]}`);
      renderCard();
    });

    el.retakeRearBtn.addEventListener("click", () => startRetake("rear", true));
    el.retakeFrontBtn.addEventListener("click", () => startRetake("front", true));

    el.captionInput.addEventListener("input", () => {
      state.caption = el.captionInput.value;
      el.charCount.textContent = `${state.caption.length}/140`;
      renderCard();
    });

    el.posFooterBtn.addEventListener("click", () => {
      state.captionPosition = "footer";
      el.posFooterBtn.classList.add("is-active");
      el.posFooterBtn.setAttribute("aria-pressed", "true");
      el.posOverlayBtn.classList.remove("is-active");
      el.posOverlayBtn.setAttribute("aria-pressed", "false");
      renderCard();
    });

    el.posOverlayBtn.addEventListener("click", () => {
      state.captionPosition = "overlay";
      el.posOverlayBtn.classList.add("is-active");
      el.posOverlayBtn.setAttribute("aria-pressed", "true");
      el.posFooterBtn.classList.remove("is-active");
      el.posFooterBtn.setAttribute("aria-pressed", "false");
      renderCard();
    });

    el.timestampToggleBtn.addEventListener("click", () => {
      state.showTimestamp = !state.showTimestamp;
      el.timestampToggleBtn.classList.toggle("is-active", state.showTimestamp);
      el.timestampToggleBtn.setAttribute("aria-pressed", String(state.showTimestamp));
      el.timestampToggleBtn.textContent = state.showTimestamp ? "Jam: Nyala" : "Jam: Mati";
      renderCard();
    });

    el.saveBtn.addEventListener("click", downloadCard);
    el.copyBtn.addEventListener("click", copyCard);
    el.shareBtn.addEventListener("click", shareCard);
    el.resetBtn.addEventListener("click", resetAll);

    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      state.deferredInstallPrompt = e;
      el.installBtn.hidden = false;
    });

    el.installBtn.addEventListener("click", async () => {
      if (!state.deferredInstallPrompt) return;
      state.deferredInstallPrompt.prompt();
      await state.deferredInstallPrompt.userChoice;
      state.deferredInstallPrompt = null;
      el.installBtn.hidden = true;
    });
  }

  function checkShareSupport() {
    try {
      if (navigator.canShare && typeof File !== "undefined") {
        const probe = new File(["binbin"], "probe.png", { type: "image/png" });
        if (navigator.canShare({ files: [probe] })) {
          el.shareBtn.hidden = false;
        }
      }
    } catch {
      el.shareBtn.hidden = true;
    }
  }

  function registerServiceWorker() {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  }

  function init() {
    bindEvents();
    checkShareSupport();
    registerServiceWorker();
    updateHeaderPill();
    startCamera("environment");
  }

  init();
})();
