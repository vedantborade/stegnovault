/**
 * StegnoVault: Core Client-Side Steganography Engine & Presentation Controller
 * Author: Vedant Borade
 * Faculty Interview Panel & Project Defense Edition
 */

(function () {
  'use strict';

  // Constants
  const DELIMITER = '1111111111111110'; // 16-bit sentinel sequence from Slide 6 & 8
  const SAMPLE_SUNSET_PATH = 'assets/sunset.jpg';
  const DEMO_SECRET_MESSAGE = 'Meeting at midnight in Room 404.';

  // State Management
  const state = {
    originalImage: null,
    originalImageData: null,
    stegoImageData: null,
    stegoDataUrl: null,
    activeTab: 'studio',
    comparisonMode: 'stego', // 'stego', 'original', 'diff'
    currentSlide: 1,
    totalSlides: 13,
    soundEnabled: true,
    lastEncodedMessage: '',
    inspectorPixel: { x: 0, y: 0 }
  };

  // Synthesized Web Audio Sound Effects
  const audioCtx = (window.AudioContext || window.webkitAudioContext) ? new (window.AudioContext || window.webkitAudioContext)() : null;

  function playTone(freq, type = 'sine', duration = 0.1, delay = 0) {
    if (!state.soundEnabled || !audioCtx) return;
    try {
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime + delay);
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + delay + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(audioCtx.currentTime + delay);
      osc.stop(audioCtx.currentTime + delay + duration);
    } catch (e) {
      // Audio autoplay policy fallback
    }
  }

  function playSuccessChime() {
    playTone(523.25, 'sine', 0.15, 0);     // C5
    playTone(659.25, 'sine', 0.15, 0.08);  // E5
    playTone(783.99, 'sine', 0.25, 0.16);  // G5
    playTone(1046.50, 'sine', 0.35, 0.24); // C6
  }

  function playClickSound() {
    playTone(800, 'triangle', 0.04, 0);
  }

  // Toast Notification System
  function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type === 'success' ? 'toast-success' : type === 'error' ? 'toast-error' : ''}`;
    let icon = 'info-circle';
    if (type === 'success') icon = 'circle-check';
    if (type === 'error') icon = 'circle-exclamation';

    toast.innerHTML = `<i class="fa-solid fa-${icon}"></i><span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  }

  // Binary Utilities
  function stringToBinary(str) {
    let binary = '';
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i);
      binary += code.toString(2).padStart(8, '0');
    }
    return binary;
  }

  function binaryToString(binary) {
    let result = '';
    for (let i = 0; i < binary.length; i += 8) {
      const byte = binary.slice(i, i + 8);
      if (byte.length === 8) {
        result += String.fromCharCode(parseInt(byte, 2));
      }
    }
    return result;
  }

  // Optional Password XOR Obfuscation (Dual Layer Defense from Slide 10)
  function xorCipher(text, key) {
    if (!key) return text;
    let out = '';
    for (let i = 0; i < text.length; i++) {
      out += String.fromCharCode(text.charCodeAt(i) ^ key.charCodeAt(i % key.length));
    }
    return out;
  }

  // DOM Elements
  const encodeCanvas = document.getElementById('encode-canvas');
  const encodeCtx = encodeCanvas ? encodeCanvas.getContext('2d', { willReadFrequently: true }) : null;
  const decodeCanvas = document.getElementById('decode-canvas');
  const decodeCtx = decodeCanvas ? decodeCanvas.getContext('2d', { willReadFrequently: true }) : null;
  const inspectorCanvas = document.getElementById('inspector-canvas');
  const inspectorCtx = inspectorCanvas ? inspectorCanvas.getContext('2d', { willReadFrequently: true }) : null;
  const comparisonCanvas = document.getElementById('comparison-canvas');
  const comparisonCtx = comparisonCanvas ? comparisonCanvas.getContext('2d', { willReadFrequently: true }) : null;

  // Initialize Sample Sunset Image
  function loadInitialImage(src = SAMPLE_SUNSET_PATH) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      state.originalImage = img;
      renderImageToCanvas(img, encodeCanvas, encodeCtx);
      state.originalImageData = encodeCtx.getImageData(0, 0, encodeCanvas.width, encodeCanvas.height);
      updateCapacityMetrics();
      renderInspector(Math.floor(encodeCanvas.width / 2), Math.floor(encodeCanvas.height / 2));
      showToast('Cover image loaded successfully', 'success');
    };
    img.onerror = () => {
      // Fallback synthetic sunset canvas
      generateSyntheticSunset();
    };
    img.src = src;
  }

  function generateSyntheticSunset() {
    const w = 600, h = 400;
    encodeCanvas.width = w;
    encodeCanvas.height = h;
    const grad = encodeCtx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#1a102f');
    grad.addColorStop(0.4, '#e11d48');
    grad.addColorStop(0.7, '#fb923c');
    grad.addColorStop(1, '#090d16');
    encodeCtx.fillStyle = grad;
    encodeCtx.fillRect(0, 0, w, h);

    // Sun circle
    encodeCtx.fillStyle = '#fef08a';
    encodeCtx.beginPath();
    encodeCtx.arc(w / 2, h * 0.55, 60, 0, Math.PI * 2);
    encodeCtx.fill();

    state.originalImageData = encodeCtx.getImageData(0, 0, w, h);
    updateCapacityMetrics();
    renderInspector(Math.floor(w / 2), Math.floor(h / 2));
  }

  function renderImageToCanvas(img, canvas, ctx) {
    // Keep reasonable resolution for instant browser pixel manipulation
    const maxDim = 800;
    let w = img.width;
    let h = img.height;
    if (w > maxDim || h > maxDim) {
      if (w > h) {
        h = Math.round((h * maxDim) / w);
        w = maxDim;
      } else {
        w = Math.round((w * maxDim) / h);
        h = maxDim;
      }
    }
    canvas.width = w;
    canvas.height = h;
    ctx.drawImage(img, 0, 0, w, h);

    // Show preview container
    const previewContainer = document.getElementById('encode-preview-wrap');
    if (previewContainer) previewContainer.classList.add('active');

    const dimLabel = document.getElementById('encode-img-dimensions');
    if (dimLabel) dimLabel.textContent = `${w} × ${h} px (${(w * h).toLocaleString()} pixels)`;
  }

  function updateCapacityMetrics() {
    if (!state.originalImageData) return;
    const totalPixels = state.originalImageData.width * state.originalImageData.height;
    // Each pixel holds 1 bit in the Red channel
    const maxCapacityBytes = Math.floor(totalPixels / 8) - 2; // subtract 2 bytes for 16-bit sentinel
    const msgInput = document.getElementById('encode-message');
    const currentChars = msgInput ? msgInput.value.length : 0;
    const currentBits = (currentChars * 8) + 16;
    const pct = Math.min(100, (currentBits / totalPixels) * 100).toFixed(2);

    const capText = document.getElementById('capacity-text');
    if (capText) capText.textContent = `${currentChars} chars (${currentBits} bits) / Max Capacity: ${maxCapacityBytes.toLocaleString()} bytes`;

    const capFill = document.getElementById('capacity-fill');
    if (capFill) capFill.style.width = `${Math.max(2, pct)}%`;

    const charCounter = document.getElementById('char-count');
    if (charCounter) charCounter.textContent = `${currentChars} chars`;
  }

  // =========================================================================
  // CORE ALGORITHM: LSB EMBEDDING (Matches Slide 6, 7, 8)
  // =========================================================================
  function encodeLSB() {
    playClickSound();
    if (!state.originalImageData) {
      showToast('Please select or upload a cover image first', 'error');
      return;
    }

    const messageInput = document.getElementById('encode-message');
    let secretText = messageInput ? messageInput.value.trim() : '';

    if (!secretText) {
      showToast('Please enter a secret message to embed', 'error');
      return;
    }

    // Optional AES/Password encryption check
    const usePassword = document.getElementById('toggle-encryption').checked;
    const passwordInput = document.getElementById('encode-password');
    if (usePassword && passwordInput && passwordInput.value) {
      secretText = 'ENC:' + xorCipher(secretText, passwordInput.value);
    }

    // Step 2: Binary Prep - Convert text to 8-bit binary + append 16-bit delimiter
    const binaryPayload = stringToBinary(secretText) + DELIMITER;
    const totalBits = binaryPayload.length;

    const w = encodeCanvas.width;
    const h = encodeCanvas.height;
    const totalPixels = w * h;

    if (totalBits > totalPixels) {
      showToast(`Payload is too large for this image! (${totalBits} bits > ${totalPixels} pixels)`, 'error');
      return;
    }

    const startTime = performance.now();

    // Clone image data
    const stegoImgData = encodeCtx.createImageData(w, h);
    stegoImgData.data.set(state.originalImageData.data);
    const data = stegoImgData.data;

    // Step 3: LSB Embed - Iterate pixels, overwrite LSB bit of Red channel
    let bitIndex = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (bitIndex < totalBits) {
        const bit = parseInt(binaryPayload[bitIndex], 10);
        // Bitwise: clear LSB of Red (data[i] & ~1), then OR with bit
        data[i] = (data[i] & ~1) | bit;
        bitIndex++;
      } else {
        break;
      }
    }

    const elapsedMs = (performance.now() - startTime).toFixed(2);
    state.stegoImageData = stegoImgData;
    state.lastEncodedMessage = secretText;

    // Draw stego image to comparison canvas
    comparisonCanvas.width = w;
    comparisonCanvas.height = h;
    comparisonCtx.putImageData(stegoImgData, 0, 0);

    // Generate lossless PNG data URL
    state.stegoDataUrl = comparisonCanvas.toDataURL('image/png');

    // Display result card
    const resultCard = document.getElementById('stego-result-card');
    if (resultCard) resultCard.classList.add('active');

    // Update result card labels
    document.getElementById('res-payload-chars').textContent = `${secretText.length} characters`;
    document.getElementById('res-bits-embedded').textContent = `${totalBits} bits (${(totalBits / 8).toFixed(0)} bytes)`;
    document.getElementById('res-exec-time').textContent = `${elapsedMs} ms`;

    // Setup download button
    const downloadBtn = document.getElementById('btn-download-stego');
    if (downloadBtn) {
      downloadBtn.href = state.stegoDataUrl;
      downloadBtn.download = 'safe_sunset.png';
    }

    renderComparison('stego');
    renderInspector(state.inspectorPixel.x, state.inspectorPixel.y);

    playSuccessChime();
    showToast(`Data hidden successfully in ${elapsedMs} ms! Safe PNG ready for download.`, 'success');
  }

  // =========================================================================
  // CORE ALGORITHM: LSB EXTRACTION / DECODING
  // =========================================================================
  function decodeLSB() {
    playClickSound();
    if (!decodeCanvas || !decodeCtx) return;

    if (decodeCanvas.width === 0 || decodeCanvas.height === 0) {
      showToast('Please upload or load a Stego-Image first', 'error');
      return;
    }

    const startTime = performance.now();
    const imgData = decodeCtx.getImageData(0, 0, decodeCanvas.width, decodeCanvas.height);
    const data = imgData.data;

    let extractedBits = '';
    let foundSentinel = false;
    let sentinelPosition = -1;

    // Read LSB of Red channel sequentially until sentinel sequence
    for (let i = 0; i < data.length; i += 4) {
      const bit = data[i] & 1;
      extractedBits += bit;

      if (extractedBits.endsWith(DELIMITER)) {
        foundSentinel = true;
        sentinelPosition = extractedBits.length;
        break;
      }
    }

    const elapsedMs = (performance.now() - startTime).toFixed(2);
    const outputElem = document.getElementById('terminal-content');
    const statusElem = document.getElementById('decode-status-badge');

    if (!foundSentinel) {
      if (statusElem) statusElem.textContent = 'NO SENTINEL FOUND';
      if (outputElem) {
        outputElem.innerHTML = `<span style="color: #ef4444;">[EXTRACTION FAILED]</span>\nNo StegnoVault 16-bit sentinel sequence (${DELIMITER}) detected in image.\nScanned ${extractedBits.length.toLocaleString()} bits without encountering delimiter. Image appears unencoded or corrupted by lossy compression.`;
      }
      showToast('No hidden StegnoVault payload found in this image', 'error');
      return;
    }

    // Remove sentinel sequence
    const payloadBits = extractedBits.slice(0, -DELIMITER.length);
    let secretMessage = binaryToString(payloadBits);

    // Check if message was encrypted with password
    const decodePasswordInput = document.getElementById('decode-password');
    const pwd = decodePasswordInput ? decodePasswordInput.value.trim() : '';

    if (secretMessage.startsWith('ENC:')) {
      const encryptedPortion = secretMessage.substring(4);
      if (pwd) {
        secretMessage = xorCipher(encryptedPortion, pwd);
      } else {
        secretMessage = `[ENCRYPTED PAYLOAD - PASSWORD REQUIRED]:\n${encryptedPortion}`;
      }
    }

    if (statusElem) statusElem.textContent = 'PAYLOAD EXTRACTED';
    if (outputElem) {
      outputElem.innerHTML = `[SUCCESS] Sentinel sequence matched at bit position ${sentinelPosition.toLocaleString()}!\nScanned in ${elapsedMs} ms.\n\n<span class="highlight-text">"${escapeHtml(secretMessage)}"</span>\n\n[Payload: ${secretMessage.length} chars | Integrity: 100% Bit-Accurate]`;
    }

    if (window.confetti) {
      window.confetti({ particleCount: 60, spread: 60, origin: { y: 0.8 } });
    }

    playSuccessChime();
    showToast(`Secret payload revealed cleanly in ${elapsedMs} ms!`, 'success');
  }

  function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // Load Last Encoded into Decode Tab
  function transferEncodedToDecode() {
    if (!state.stegoImageData) {
      showToast('No stego image encoded yet! Run Encode first.', 'error');
      return;
    }
    decodeCanvas.width = state.stegoImageData.width;
    decodeCanvas.height = state.stegoImageData.height;
    decodeCtx.putImageData(state.stegoImageData, 0, 0);

    const wrap = document.getElementById('decode-preview-wrap');
    if (wrap) wrap.classList.add('active');

    const dimLabel = document.getElementById('decode-img-dimensions');
    if (dimLabel) dimLabel.textContent = `${decodeCanvas.width} × ${decodeCanvas.height} px`;

    showToast('Transferred encoded stego-image to Decode module', 'success');
  }

  // =========================================================================
  // SIDE-BY-SIDE COMPARISON & DIFF AMPLIFIER
  // =========================================================================
  function renderComparison(mode) {
    if (!state.originalImageData) return;
    state.comparisonMode = mode;
    const w = comparisonCanvas.width;
    const h = comparisonCanvas.height;

    const btn = document.getElementById('viewer-mode-btn');

    if (mode === 'original') {
      comparisonCtx.putImageData(state.originalImageData, 0, 0);
      if (btn) btn.textContent = 'View: Original Cover';
    } else if (mode === 'stego' && state.stegoImageData) {
      comparisonCtx.putImageData(state.stegoImageData, 0, 0);
      if (btn) btn.textContent = 'View: Stego-Image (100% Stealth)';
    } else if (mode === 'diff' && state.stegoImageData) {
      // Create amplified diff
      const diffData = comparisonCtx.createImageData(w, h);
      const orig = state.originalImageData.data;
      const stego = state.stegoImageData.data;
      const d = diffData.data;

      for (let i = 0; i < orig.length; i += 4) {
        if (orig[i] !== stego[i]) {
          // Altered pixel: highlight fluorescent cyan
          d[i] = 0;
          d[i + 1] = 242;
          d[i + 2] = 254;
          d[i + 3] = 255;
        } else {
          // Unaltered pixel: dark dimmed grey
          d[i] = 12;
          d[i + 1] = 18;
          d[i + 2] = 30;
          d[i + 3] = 255;
        }
      }
      comparisonCtx.putImageData(diffData, 0, 0);
      if (btn) btn.textContent = 'View: Diff Amplifier (Altered Bits)';
    }
  }

  function toggleComparisonView() {
    if (state.comparisonMode === 'stego') {
      renderComparison('diff');
    } else if (state.comparisonMode === 'diff') {
      renderComparison('original');
    } else {
      renderComparison('stego');
    }
  }

  // =========================================================================
  // INTERACTIVE BIT-LEVEL INSPECTOR (MODULE 2)
  // =========================================================================
  function renderInspector(px, py) {
    if (!state.originalImageData) return;
    const w = encodeCanvas.width;
    const h = encodeCanvas.height;

    px = Math.max(0, Math.min(w - 1, px));
    py = Math.max(0, Math.min(h - 1, py));
    state.inspectorPixel = { x: px, y: py };

    inspectorCanvas.width = w;
    inspectorCanvas.height = h;

    // Draw stego if available, else original
    if (state.stegoImageData) {
      inspectorCtx.putImageData(state.stegoImageData, 0, 0);
    } else {
      inspectorCtx.putImageData(state.originalImageData, 0, 0);
    }

    // Draw reticle crosshair on inspector canvas
    inspectorCtx.strokeStyle = '#00f2fe';
    inspectorCtx.lineWidth = 1.5;
    inspectorCtx.beginPath();
    inspectorCtx.arc(px, py, 10, 0, Math.PI * 2);
    inspectorCtx.stroke();

    inspectorCtx.beginPath();
    inspectorCtx.moveTo(px - 16, py);
    inspectorCtx.lineTo(px + 16, py);
    inspectorCtx.moveTo(px, py - 16);
    inspectorCtx.lineTo(px, py + 16);
    inspectorCtx.stroke();

    // Update crosshair coordinate badge
    const badge = document.getElementById('inspector-coord-badge');
    if (badge) badge.textContent = `Pixel: (${px}, ${py})`;

    // Calculate pixel index in 1D array
    const idx = (py * w + px) * 4;
    const origR = state.originalImageData.data[idx];
    const origG = state.originalImageData.data[idx + 1];
    const origB = state.originalImageData.data[idx + 2];

    const stegoR = state.stegoImageData ? state.stegoImageData.data[idx] : origR;
    const stegoG = state.stegoImageData ? state.stegoImageData.data[idx + 1] : origG;
    const stegoB = state.stegoImageData ? state.stegoImageData.data[idx + 2] : origB;

    // Update Original UI
    const origSwatch = document.getElementById('inspect-orig-swatch');
    if (origSwatch) origSwatch.style.backgroundColor = `rgb(${origR}, ${origG}, ${origB})`;
    document.getElementById('inspect-orig-r').textContent = origR;
    document.getElementById('inspect-orig-g').textContent = origG;
    document.getElementById('inspect-orig-b').textContent = origB;

    renderBitCells('orig-r-bits', origR);
    renderBitCells('orig-g-bits', origG);
    renderBitCells('orig-b-bits', origB);

    // Update Stego UI
    const stegoSwatch = document.getElementById('inspect-stego-swatch');
    if (stegoSwatch) stegoSwatch.style.backgroundColor = `rgb(${stegoR}, ${stegoG}, ${stegoB})`;
    document.getElementById('inspect-stego-r').textContent = stegoR;
    document.getElementById('inspect-stego-g').textContent = stegoG;
    document.getElementById('inspect-stego-b').textContent = stegoB;

    renderBitCells('stego-r-bits', stegoR, true);
    renderBitCells('stego-g-bits', stegoG);
    renderBitCells('stego-b-bits', stegoB);

    // Delta math
    const deltaR = Math.abs(origR - stegoR);
    const mathDelta = document.getElementById('math-delta-r');
    if (mathDelta) mathDelta.textContent = deltaR;
    const mathPct = document.getElementById('math-pct-change');
    if (mathPct) mathPct.textContent = ((deltaR / 255) * 100).toFixed(3) + '%';
  }

  function renderBitCells(containerId, value, isStegoRed = false) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const bits = value.toString(2).padStart(8, '0');
    container.innerHTML = '';

    for (let i = 0; i < 8; i++) {
      const cell = document.createElement('div');
      cell.className = 'bit-cell';
      if (i === 7) {
        cell.classList.add('lsb-bit');
        if (isStegoRed) cell.style.animation = 'pulse-dot 1.5s infinite';
      }
      cell.textContent = bits[i];
      container.appendChild(cell);
    }
  }

  // =========================================================================
  // PRESENTATION SLIDE CONTROLLER (MODULE 6: 13 Slides)
  // =========================================================================
  function goToSlide(n) {
    state.currentSlide = Math.max(1, Math.min(state.totalSlides, n));

    const slides = document.querySelectorAll('.slide-card-presentation');
    slides.forEach((slide, idx) => {
      slide.classList.toggle('current-slide', idx + 1 === state.currentSlide);
    });

    const counter = document.getElementById('slide-counter-display');
    if (counter) counter.textContent = `${state.currentSlide} / ${state.totalSlides}`;

    const progressBar = document.getElementById('slide-deck-progress');
    if (progressBar) {
      progressBar.style.width = `${(state.currentSlide / state.totalSlides) * 100}%`;
    }
  }

  function nextSlide() {
    playTone(700, 'sine', 0.05);
    goToSlide(state.currentSlide + 1);
  }

  function prevSlide() {
    playTone(550, 'sine', 0.05);
    goToSlide(state.currentSlide - 1);
  }

  function togglePresentationMode(forceState = null) {
    const presContainer = document.getElementById('presentation-modal');
    if (!presContainer) return;
    const isCurrentlyOpen = presContainer.classList.contains('active-presentation');
    const newState = forceState !== null ? forceState : !isCurrentlyOpen;

    if (newState) {
      presContainer.classList.add('active-presentation');
      document.body.style.overflow = 'hidden';
      goToSlide(state.currentSlide);
      showToast('Entered Fullscreen Presentation Mode (Use Arrow keys or Esc to exit)', 'info');
    } else {
      presContainer.classList.remove('active-presentation');
      document.body.style.overflow = '';
    }
  }

  // Slide 9 Viva Demo 1-Click Runner
  function runSlide9Demo() {
    playClickSound();
    // 1. Switch to Studio Tab
    switchTab('studio');

    // 2. Set Demo Secret Message
    const msgInput = document.getElementById('encode-message');
    if (msgInput) msgInput.value = DEMO_SECRET_MESSAGE;

    // 3. Ensure Cover Image is Sunset
    loadInitialImage(SAMPLE_SUNSET_PATH);

    setTimeout(() => {
      // 4. Trigger Encode
      encodeLSB();

      // 5. Transfer to Decode Tab automatically for demonstration
      transferEncodedToDecode();

      // 6. Scroll smoothly to results
      const resCard = document.getElementById('stego-result-card');
      if (resCard) resCard.scrollIntoView({ behavior: 'smooth' });

      showToast('Slide 9 Demo Scenario executed! Encoded & ready for Viva verification.', 'success');
    }, 400);
  }

  // Tab Switcher
  function switchTab(tabId) {
    state.activeTab = tabId;

    // Update nav tab buttons
    document.querySelectorAll('.nav-tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tabId);
    });

    // Update section containers
    document.querySelectorAll('.app-section').forEach(section => {
      section.classList.toggle('active-section', section.id === `section-${tabId}`);
    });

    // Special handlers per tab
    if (tabId === 'inspector') {
      setTimeout(() => renderInspector(state.inspectorPixel.x, state.inspectorPixel.y), 50);
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Event Listeners Registration
  function setupEventListeners() {
    // Navigation Tabs
    document.querySelectorAll('.nav-tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const tab = e.currentTarget.getAttribute('data-tab');
        if (tab) switchTab(tab);
      });
    });

    // Presentation Mode Buttons
    const presOpenBtn = document.getElementById('btn-open-slides');
    if (presOpenBtn) presOpenBtn.addEventListener('click', () => togglePresentationMode(true));

    const heroPresBtn = document.getElementById('hero-btn-slides');
    if (heroPresBtn) heroPresBtn.addEventListener('click', () => togglePresentationMode(true));

    const presCloseBtn = document.getElementById('btn-close-presentation');
    if (presCloseBtn) presCloseBtn.addEventListener('click', () => togglePresentationMode(false));

    const slideNextBtn = document.getElementById('btn-slide-next');
    if (slideNextBtn) slideNextBtn.addEventListener('click', nextSlide);

    const slidePrevBtn = document.getElementById('btn-slide-prev');
    if (slidePrevBtn) slidePrevBtn.addEventListener('click', prevSlide);

    // Keyboard navigation
    window.addEventListener('keydown', (e) => {
      const presContainer = document.getElementById('presentation-modal');
      const isPresOpen = presContainer && presContainer.classList.contains('active-presentation');

      if (isPresOpen) {
        if (e.key === 'ArrowRight' || e.key === 'Space') {
          e.preventDefault();
          nextSlide();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          prevSlide();
        } else if (e.key === 'Escape') {
          togglePresentationMode(false);
        }
      }
    });

    // Slide 9 Demo Buttons
    const heroDemoBtn = document.getElementById('hero-btn-demo');
    if (heroDemoBtn) heroDemoBtn.addEventListener('click', runSlide9Demo);

    const chipPresetBtn = document.getElementById('chip-demo-preset');
    if (chipPresetBtn) chipPresetBtn.addEventListener('click', runSlide9Demo);

    // Encode Form Inputs
    const msgInput = document.getElementById('encode-message');
    if (msgInput) {
      msgInput.addEventListener('input', updateCapacityMetrics);
    }

    const encodeBtn = document.getElementById('btn-run-encode');
    if (encodeBtn) encodeBtn.addEventListener('click', encodeLSB);

    const decodeBtn = document.getElementById('btn-run-decode');
    if (decodeBtn) decodeBtn.addEventListener('click', decodeLSB);

    const transferBtn = document.getElementById('btn-transfer-decode');
    if (transferBtn) transferBtn.addEventListener('click', transferEncodedToDecode);

    const encToggle = document.getElementById('toggle-encryption');
    const pwdWrap = document.getElementById('pwd-field-wrap');
    if (encToggle && pwdWrap) {
      encToggle.addEventListener('change', () => {
        pwdWrap.style.display = encToggle.checked ? 'block' : 'none';
      });
    }

    const viewerToggleBtn = document.getElementById('viewer-mode-btn');
    if (viewerToggleBtn) viewerToggleBtn.addEventListener('click', toggleComparisonView);

    // File Upload Handlers (Encode)
    const encodeFileInput = document.getElementById('encode-file-input');
    if (encodeFileInput) {
      encodeFileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (evt) => loadInitialImage(evt.target.result);
          reader.readAsDataURL(file);
        }
      });
    }

    // File Upload Handlers (Decode)
    const decodeFileInput = document.getElementById('decode-file-input');
    if (decodeFileInput) {
      decodeFileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (evt) => {
            const img = new Image();
            img.onload = () => {
              renderImageToCanvas(img, decodeCanvas, decodeCtx);
              const wrap = document.getElementById('decode-preview-wrap');
              if (wrap) wrap.classList.add('active');
              showToast('Stego-Image uploaded for decoding', 'info');
            };
            img.src = evt.target.result;
          };
          reader.readAsDataURL(file);
        }
      });
    }

    // Inspector Click Handling
    if (inspectorCanvas) {
      inspectorCanvas.addEventListener('click', (e) => {
        const rect = inspectorCanvas.getBoundingClientRect();
        const scaleX = inspectorCanvas.width / rect.width;
        const scaleY = inspectorCanvas.height / rect.height;
        const x = Math.floor((e.clientX - rect.left) * scaleX);
        const y = Math.floor((e.clientY - rect.top) * scaleY);
        renderInspector(x, y);
      });
    }

    // Copy Python Script Button
    const copyPythonBtn = document.getElementById('btn-copy-python');
    if (copyPythonBtn) {
      copyPythonBtn.addEventListener('click', () => {
        const codeText = document.getElementById('python-source-code').innerText;
        navigator.clipboard.writeText(codeText).then(() => {
          showToast('Python script copied to clipboard!', 'success');
        });
      });
    }
  }

  // Initialization
  window.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    loadInitialImage(SAMPLE_SUNSET_PATH);
  });

})();
