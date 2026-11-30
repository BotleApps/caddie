"""Export the Magic Cove icon pair. Requires librsvg and macOS iconutil."""
from pathlib import Path
import base64
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent
SVG = 'http://www.w3.org/2000/svg'
ET.register_namespace('', SVG)


def render(source, target, size):
    subprocess.run([
        'rsvg-convert', '--width', str(size), '--height', str(size),
        str(source), '--output', str(target),
    ], check=True)


def data_uri(path):
    return 'data:image/png;base64,' + base64.b64encode(path.read_bytes()).decode()


for theme in ('dark', 'light'):
    source = ROOT / f'caddie-{theme}.svg'
    for size in (16, 32, 64, 128, 256, 512, 1024):
        render(source, ROOT / f'caddie-{theme}-{size}.png', size)

    # Also offer the standalone symbol, with the same artboard and alignment.
    tree = ET.parse(source)
    root = tree.getroot()
    for child in list(root):
        if child.get('id') == 'tile':
            root.remove(child)
    mark = ROOT / f'caddie-{theme}-mark.svg'
    tree.write(mark, encoding='unicode')
    render(mark, ROOT / f'caddie-{theme}-mark-1024.png', 1024)

    with tempfile.TemporaryDirectory(prefix='.icon-export-', dir=ROOT) as staging:
        iconset = Path(staging) / f'caddie-{theme}.iconset'
        iconset.mkdir()
        for size in (16, 32, 128, 256, 512):
            for scale in (1, 2):
                suffix = '@2x' if scale == 2 else ''
                shutil.copyfile(
                    ROOT / f'caddie-{theme}-{size * scale}.png',
                    iconset / f'icon_{size}x{size}{suffix}.png',
                )
        subprocess.run([
            'iconutil', '--convert', 'icns', str(iconset),
            '--output', str(ROOT / f'caddie-{theme}.icns'),
        ], check=True)

parts = ['''<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="1160" viewBox="0 0 1440 1160">
<rect width="1440" height="1160" fill="#101019"/>
<g font-family="Helvetica Neue,Arial,sans-serif">
<text x="72" y="68" fill="#c5a4e7" font-size="17" letter-spacing="4">CADDIE / MAGIC COVE</text>
<text x="72" y="135" fill="#fbf5ff" font-size="46" font-weight="600">One identity. Two ways to escape.</text>
<text x="72" y="178" fill="#a69bb5" font-size="21">Matching geometry · theme-tuned colour · sunset, sea and a little magic</text>''']

for theme, x, bg, ink, muted, border, label, subtitle in (
    ('dark', 72, '#191524', '#fff7ff', '#b3a5c4', '#30243e', 'Midnight', 'Soft glow. Violet, pink and golden peach.'),
    ('light', 744, '#f7f3fa', '#30203d', '#796586', '#e3d8e9', 'Porcelain', 'Richer colour. Amber magic. Warm ivory.'),
):
    image = data_uri(ROOT / f'caddie-{theme}-1024.png')
    parts.append(f'''<rect x="{x}" y="228" width="624" height="840" rx="28" fill="{bg}" stroke="{border}"/>
<image x="{x+112}" y="274" width="400" height="400" href="{image}"/>
<text x="{x+40}" y="739" fill="{ink}" font-size="32" font-weight="600">{label}</text>
<text x="{x+40}" y="780" fill="{muted}" font-size="19">{subtitle}</text>
<path d="M{x+40} 815 H{x+584}" stroke="{border}"/>
<text x="{x+40}" y="855" fill="{muted}" font-size="13" letter-spacing="2">ACTUAL SIZE / DOCK TO FAVICON</text>''')
    for size, left in ((128, 45), (64, 235), (32, 375), (16, 491)):
        image = data_uri(ROOT / f'caddie-{theme}-{size}.png')
        image_x, image_y = x + left, 954 - size / 2
        parts.append(f'''<image x="{image_x}" y="{image_y}" width="{size}" height="{size}" href="{image}"/>
<text x="{image_x+size/2}" y="1040" text-anchor="middle" fill="{muted}" font-size="14">{size}px</text>''')

parts.append('''<text x="72" y="1120" fill="#a69bb5" font-size="17">SVG · PNG 16–1024px · macOS ICNS · transparent symbols</text></g></svg>''')
preview = ROOT / 'magic-cove-preview.svg'
preview.write_text('\n'.join(parts))
subprocess.run(['rsvg-convert', str(preview), '--output', str(ROOT / 'magic-cove-preview.png')], check=True)
print(f'Exported dark and light Magic Cove assets to {ROOT}')
