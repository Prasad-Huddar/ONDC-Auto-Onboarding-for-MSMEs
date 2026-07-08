from PIL import Image, ImageDraw, ImageFont
import os

# Create a realistic-looking certificate image
width, height = 800, 1000
image = Image.new('RGB', (width, height), 'white')
draw = ImageDraw.Draw(image)

# Add typical certificate text
text_content = [
    (250, 50, "GOVERNMENT OF INDIA", 20),
    (200, 100, "UDYAM REGISTRATION CERTIFICATE", 25),
    (50, 200, "Udyam Registration Number: UDYAM-MH-22-0045678", 18),
    (50, 250, "Name of Enterprise: REALISTIC TRADERS", 18),
    (50, 300, "Major Activity: MANUFACTURING", 18),
    (50, 400, "Official Address:", 18),
    (50, 430, "Plot 12, Industrial Estate, Mumbai", 16),
    (50, 500, "GSTIN: 27ABCDE1234F1Z5", 18),
    (50, 800, "Date: 2024-01-01", 16),
    (550, 850, "Authorized Signatory", 16),
]

try:
    # Try to use a default font
    font = ImageDraw.getfont()
except:
    font = None

for x, y, text, size in text_content:
    draw.text((x, y), text, fill="black", font=font)

# Add a "Signature" (scribble)
draw.line([(550, 820), (650, 830), (580, 840), (680, 820)], fill="blue", width=2)
draw.text((580, 800), "(Signed)", fill="blue")

output_path = "temp/test_certificate.png"
if not os.path.exists("temp"):
    os.makedirs("temp")
image.save(output_path)
print(f"Created test certificate at {output_path}")
