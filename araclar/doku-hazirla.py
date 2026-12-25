# Poly Haven'dan indirilen ham doku ve gökyüzü dosyalarını oyunun kullandığı küçük dosyalara çevirir.
# Kullanım: python araclar/doku-hazirla.py <ham klasör>   (Pillow ve Node gerekir)
import sys, os, subprocess, tempfile
from PIL import Image, ImageChops, ImageStat
from concurrent.futures import ThreadPoolExecutor
HAM = sys.argv[1]; BU = os.path.dirname(os.path.abspath(__file__)); CIKIS = os.path.join(BU, '..', 'public', 'doku'); os.makedirs(CIKIS, exist_ok=True)
ZEMIN = {'asfalt': 'asphalt_04', 'asfalt_eski': 'asphalt_02', 'asfalt_genis': 'aerial_asphalt_01', 'meydan': 'granite_tile_04', 'kaldirim': 'concrete_pavers_02', 'parke': 'cobblestone_pavement'}
DUVAR = {'siva': 'plastered_wall_03', 'tugla': 'red_bricks_04', 'tas': 'white_sandstone_bricks_03', 'kesme': 'stone_brick_wall_001', 'kiremit': 'clay_roof_tiles_02', 'beton': 'plastered_wall_04'}
GOK = ['kloofendal_48d_partly_cloudy_puresky', 'kloppenheim_06_puresky', 'qwantani_morning_puresky']

def doku(i):
    ad, k, n = i; ac = lambda m: Image.open(os.path.join(HAM, f'{k}_{m}.jpg')).convert('RGB').resize((n, n), Image.LANCZOS)
    d, N, a = (ac(m) for m in ('Diffuse', 'nor_gl', 'arm')); ao, pur, _ = a.split(); g = ao.point(lambda v: int(255 * 0.45 + v * 0.55))
    d = ImageChops.multiply(d, Image.merge('RGB', (g, g, g)))  # derz gölgesi renge işlenir
    d.save(os.path.join(CIKIS, ad + '_renk.webp'), quality=84, method=4); x, y, _ = N.split()
    Image.merge('RGB', (x, y, pur)).save(os.path.join(CIKIS, ad + '_yuzey.webp'), quality=88, method=4)  # normal x, normal y, pürüz
    return ad, [round(v / 255, 3) for v in ImageStat.Stat(d).mean]

def gok(k):
    t = os.path.join(tempfile.gettempdir(), k + '.rgb'); s = subprocess.run(['node', os.path.join(BU, 'gok-hazirla.mjs'), os.path.join(HAM, k + '.hdr'), t], capture_output=True, text=True, check=True).stdout.strip()
    Image.frombytes('RGB', (4096, 1024), open(t, 'rb').read()).save(os.path.join(CIKIS, 'gok_' + k.replace('_puresky', '') + '.webp'), quality=90, method=4); os.remove(t); return k, s

with ThreadPoolExecutor(8) as e:
    s = e.map(doku, [(a, k, 2048) for a, k in ZEMIN.items()] + [(a, k, 1024) for a, k in DUVAR.items()]); g = e.map(gok, GOK)
    for i in list(s) + list(g): print(*i)
