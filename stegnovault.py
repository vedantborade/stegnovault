#!/usr/bin/env python3
"""
StegnoVault: Secure Data Hiding Application
Protecting Confidential Personal Notes & Messages Using Least Significant Bit (LSB) Image Steganography

Author: Vedant Borade
Target Audience: Faculty Interview Panel
Domain: Computer Science & Security Project
"""

import os
import sys
from PIL import Image

# 16-bit sentinel sequence to mark end of secret message
DELIMITER = "1111111111111110"


def text_to_binary(secret_message: str) -> str:
    """Convert plaintext string to 8-bit binary stream + 16-bit delimiter."""
    binary_stream = ''.join([format(ord(char), '08b') for char in secret_message])
    return binary_stream + DELIMITER


def binary_to_text(binary_stream: str) -> str:
    """Convert binary stream back to plaintext string."""
    characters = []
    for i in range(0, len(binary_stream), 8):
        byte = binary_stream[i:i+8]
        if len(byte) == 8:
            characters.append(chr(int(byte, 2)))
    return ''.join(characters)


def hide_message(image_path: str, secret_message: str, output_path: str) -> bool:
    """
    Embeds secret_message into the Least Significant Bit (LSB) of the Red channel
    of image_path, and saves the stego-image as output_path (PNG lossless).
    """
    if not os.path.exists(image_path):
        print(f"[ERROR] Cover image '{image_path}' not found.")
        return False

    image = Image.open(image_path).convert('RGB')
    width, height = image.size
    total_pixels = width * height

    binary_msg = text_to_binary(secret_message)
    total_bits = len(binary_msg)

    if total_bits > total_pixels:
        print(f"[ERROR] Message too large! Requires {total_bits} pixels, but image only has {total_pixels} pixels.")
        return False

    print(f"[*] Hiding payload: {len(secret_message)} chars ({total_bits} bits with delimiter)...")
    print(f"[*] Cover Image: {image_path} ({width}x{height} = {total_pixels} pixels)")

    pixels = image.load()
    data_index = 0

    for x in range(width):
        for y in range(height):
            if data_index < total_bits:
                r, g, b = pixels[x, y]
                # Modify LSB bit of Red channel
                bit = int(binary_msg[data_index])
                r = (r & ~1) | bit
                pixels[x, y] = (r, g, b)
                data_index += 1
            else:
                break
        if data_index >= total_bits:
            break

    # Lossless save (always save as PNG to preserve LSB bits)
    if not output_path.lower().endswith('.png'):
        output_path += '.png'

    image.save(output_path, format='PNG')
    print(f"[SUCCESS] Encoded stego-image saved to: {output_path}")
    print(f"[INFO] Color alteration: at most 1 unit in Red channel (imperceptible to human eye).")
    return True


def extract_message(stego_image_path: str) -> str:
    """
    Extracts the hidden payload from the Least Significant Bit (LSB) of the Red channel
    until encountering the 16-bit sentinel sequence (1111111111111110).
    """
    if not os.path.exists(stego_image_path):
        print(f"[ERROR] Stego-image '{stego_image_path}' not found.")
        return ""

    image = Image.open(stego_image_path).convert('RGB')
    width, height = image.size
    pixels = image.load()

    extracted_bits = ""
    delimiter_len = len(DELIMITER)

    print(f"[*] Scanning pixel bits from: {stego_image_path}...")

    for x in range(width):
        for y in range(height):
            r, g, b = pixels[x, y]
            # Extract LSB of Red channel
            extracted_bits += str(r & 1)

            # Check if trailing sentinel delimiter has been reached
            if extracted_bits.endswith(DELIMITER):
                payload_bits = extracted_bits[:-delimiter_len]
                extracted_text = binary_to_text(payload_bits)
                print(f"[SUCCESS] Sentinel delimiter found at bit position {len(extracted_bits)}!")
                print(f"[PAYLOAD REVEALED]: \"{extracted_text}\"")
                return extracted_text

    print("[WARNING] Sentinel delimiter was not found. Image may not contain a StegnoVault payload.")
    return ""


def run_demo():
    """Runs the Slide 9 demonstration scenario."""
    print("=" * 60)
    print(" StegnoVault: Slide 9 Viva Demonstration Scenario")
    print(" Presented By: Vedant Borade")
    print("=" * 60)

    sample_cover = os.path.join(os.path.dirname(__file__), "assets", "sunset.jpg")
    output_stego = os.path.join(os.path.dirname(__file__), "safe_sunset.png")
    secret_note = "Meeting at midnight in Room 404."

    if not os.path.exists(sample_cover):
        print(f"[!] Sample cover image not found at: {sample_cover}")
        # Create a basic image if asset is missing
        img = Image.new('RGB', (400, 300), color=(120, 80, 160))
        img.save(sample_cover)

    print(f"\n[PHASE 1: ENCODING]")
    print(f"Input Note: \"{secret_note}\"")
    hide_message(sample_cover, secret_note, output_stego)

    print(f"\n[PHASE 2: DECODING & VERIFICATION]")
    revealed = extract_message(output_stego)

    print("\n[VERIFICATION RESULT]:")
    if revealed == secret_note:
        print("[MATCH VALIDATED] Extracted text matches secret message 100% cleanly!")
    else:
        print("[MISMATCH] Verification failed.")
    print("=" * 60)


if __name__ == "__main__":
    if len(sys.argv) > 1:
        cmd = sys.argv[1].lower()
        if cmd == "encode" and len(sys.argv) >= 4:
            cover = sys.argv[2]
            msg = sys.argv[3]
            out = sys.argv[4] if len(sys.argv) > 4 else "safe_output.png"
            hide_message(cover, msg, out)
        elif cmd == "decode" and len(sys.argv) >= 3:
            stego = sys.argv[2]
            extract_message(stego)
        elif cmd == "demo":
            run_demo()
        else:
            print("Usage:")
            print("  python stegnovault.py demo")
            print("  python stegnovault.py encode <cover_image> <secret_text> [output_stego.png]")
            print("  python stegnovault.py decode <stego_image.png>")
    else:
        run_demo()
