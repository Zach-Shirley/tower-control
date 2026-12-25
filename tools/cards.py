# Cuts the airport list pictures from the landscapes: python tools/cards.py
from PIL import Image
for k in ('meadow', 'harbour', 'rivers', 'mesa', 'island', 'fjord'):
    im = Image.open(f'art/{k}-w.jpg').convert('RGB').transpose(Image.ROTATE_90); w, h = im.size; cx, cy = w // 2, h // 2; im.crop((cx - 560, cy - 330, cx + 560, cy + 330)).resize((672, 396), Image.LANCZOS).save(f'art/{k}-card.jpg', quality=82)
