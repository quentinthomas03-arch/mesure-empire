# Dessine une fois pour toutes les portraits et les pictos de l'interface (data/icones.json) : le jeu n'a plus à le faire
# au lancement. À relancer quand src/ui/icones.js, un personnage ou les couleurs changent.
# python3 -m http.server 8765 &  puis  python3 outils/dessiner-icones.py   (demande playwright)
import asyncio, json, pathlib
from playwright.async_api import async_playwright
SORTIE = pathlib.Path(__file__).resolve().parent.parent / 'data' / 'icones.json'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await b.new_page(); await pg.goto('http://localhost:8765'); await pg.wait_for_function('window.__jeu && window.__persos', timeout=300000)
        r = await pg.evaluate("async () => { const m = await import('/src/ui/icones.js'), P = __persos, A = await import('/src/scene/assets.js'); await A.chargerTout(Object.values(P).map((x) => A.chemin('characters', x.modele))); return m.genererIcones(P); }")
        SORTIE.write_text(json.dumps(r, separators=(',', ':'))); print(len(r), 'images,', SORTIE.stat().st_size // 1024, 'ko'); await b.close()
asyncio.run(main())
