# StegnoVault: Secure Data Hiding Application

[![Live Demo](https://img.shields.io/badge/Live_Demo-GitHub_Pages-2ea44f?style=flat-square)](https://vedantborade.github.io/stegnovault/) [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)
### Protecting Confidential Personal Notes & Messages Using Least Significant Bit (LSB) Image Steganography

**Presented By:** Vedant Borade  
**Target Audience:** Faculty Interview Panel  
**Domain:** Computer Science & Cybersecurity  

---

## 🌟 Executive Summary & Project Purpose

StegnoVault is an interactive, client-side steganographic application built to conceal sensitive personal notes, passwords, and confidential text payloads directly inside digital cover images (PNG/JPEG) without causing noticeable degradation to image quality.

Unlike traditional cryptography which scrambles text into suspicious ciphertext (attracting immediate attention from eavesdroppers and censors), **Steganography conceals the very existence of the confidential payload**. The carrier image appears 100% standard and harmless to human vision.

---

## 🚀 Key Modules & Capabilities

1. **🔒 Data Encoding (Steganographic Embedder)**:
   - Converts plaintext ASCII into an 8-bit binary stream.
   - Appends a 16-bit sentinel sequence (`1111111111111110`) as an EOF marker.
   - Replaces the 8th bit (LSB) of each pixel's Red channel with the payload bit: `r = (r & ~1) | bit`.
   - Generates a stealth **Stego-Image** saved in lossless PNG format.

2. **🔓 Data Decoding (Payload Extraction Engine)**:
   - Scans modified stego-images pixel by pixel.
   - Extracts the lowest bit of the Red channel (`r & 1`).
   - Immediately terminates reading once the 16-bit sentinel sequence (`1111111111111110`) is reached, cleanly preventing image noise from polluting the message.
   - Reconstructs 8-bit binary streams back into clean UTF-8/ASCII text.

3. **🔬 Bit-Level Inspector (LSB Visualizer)**:
   - Interactive reticle crosshair allowing faculty to click any pixel `(x, y)` on the canvas.
   - Side-by-side color swatches and 8-bit binary breakdown for Red, Green, and Blue channels before and after encoding.
   - Visualizes the mathematical fact that color intensity only shifts by $\pm 1$ ($1/255 \approx 0.392\%$), mathematically proving imperceptibility.

4. **⚡ Slide 9 Viva Demonstration Scenario (1-Click Run)**:
   - One-click trigger simulating the standard demonstration:
     - **Cover Image:** `assets/sunset.jpg`
     - **Secret Note:** `"Meeting at midnight in Room 404."`
     - **Output:** `safe_sunset.png`
     - **Verification:** Instant extraction and parity validation.

5. **📊 Cryptography vs Steganography Matrix**:
   - Detailed comparison of threat models, attacker awareness, ciphertext vs innocent carrier, and optimal hybrid dual-layer defense.

6. **💻 Python PIL Implementation Sandbox**:
   - Includes the exact Python Pillow code from Slide 8, interactive line explanations, and downloadable `stegnovault.py`.

7. **🎯 Full-Screen 13-Slide Presentation Mode**:
   - Full slideshow deck mirroring all 13 slides from the project submission deck with keyboard navigation (Arrow keys, Space, Esc), slide counter, and presenter timer.

8. **🎓 Faculty Viva Interview Guide & Q&A Cards**:
   - Prepared answers for expected faculty questions regarding LSB mechanisms, PNG vs JPEG compression loss, sentinel delimiter design, and payload capacity calculation.

---

## 📁 File Structure

```text
stegnovault/
├── index.html              # Main application & interactive presentation deck
├── style.css               # Cybersecurity dark theme stylesheet
├── app.js                  # LSB canvas engine, Bit Inspector & slide controller
├── stegnovault.py          # Standalone Python Pillow CLI implementation
├── README.md               # Project documentation & viva defense notes
└── assets/
    ├── sunset.jpg          # Sample cover image
    └── cyber_shield.webp   # Cybersecurity shield graphic
```

---

## 🛠️ How to Run

### Option 1: Web Application (Zero Installation Needed)
Double-click `index.html` in any modern web browser (Google Chrome, Microsoft Edge, Mozilla Firefox, Brave).

### Option 2: Standalone Python Script
If Python 3 and Pillow are installed on your machine:
```bash
cd stegnovault
python stegnovault.py demo
python stegnovault.py encode assets/sunset.jpg "Secret Message" safe_output.png
python stegnovault.py decode safe_output.png
```

---

## 🎓 Faculty Interview Q&A Quick Reference

- **Q: Why is LSB change imperceptible to human eyes?**  
  *A:* Digital RGB channels span 0 to 255. Altering the 8th bit changes color intensity by at most 1 unit ($1/255 \approx 0.39\%$). The human eye cannot detect this microscopic difference without specialized algorithmic steganalysis.

- **Q: Why must output images be saved as PNG instead of JPEG?**  
  *A:* JPEG applies lossy Discrete Cosine Transform (DCT) quantization during compression, altering subtle pixel values and corrupting LSB bits. PNG employs lossless DEFLATE compression, preserving every single bit.

- **Q: Why use the 16-bit sentinel sequence (`1111111111111110`)?**  
  *A:* An image contains millions of pixels. The delimiter marks the exact end of the message payload so the decoder stops cleanly without reading subsequent uninitialized pixel noise.
