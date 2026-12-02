"""Optional browser QA for the local rendering fixture (pip install playwright).
No ChatGPT account, credentials, or external web pages are involved.
"""
import json
import base64
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=os.environ.get('COMPOSER_TEST_CHROME') or None,
        headless=True,
    )
    try:
        page = browser.new_page(viewport={'width': 1100, 'height': 800})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        # Assemble a self-owned local fixture in a blank test page. No navigation,
        # external network requests, or browser policy changes are required.
        def module_url(name):
            source = (root / name).read_text(encoding='utf-8')
            for dependency in ('progress-theme.mjs', 'progress-math.mjs'):
                if f"'./{dependency}'" in source:
                    source = source.replace(f"'./{dependency}'", repr(module_url(dependency)))
            return 'data:text/javascript;base64,' + base64.b64encode(source.encode()).decode()
        html = (root / 'composer-render.fixture.html').read_text(encoding='utf-8')
        css = (root / 'composer-progress.css').read_text(encoding='utf-8')
        html = html.replace('<link rel="stylesheet" href="composer-progress.css">', '<style>' + css + '</style>')
        html = html.replace("'composer-progress.mjs'", repr(module_url('composer-progress.mjs')))
        page.set_content(html, wait_until='load')
        page.wait_for_function("document.querySelector('#results').textContent !== 'pending'")
        results = json.loads(page.locator('#results').text_content())
        for result in results:
            print(('PASS ' if result['ok'] else 'FAIL ') + result['name'])
        print(f"{sum(r['ok'] for r in results)}/{len(results)} assertions passed")
        assert not errors, errors
        assert all(r['ok'] for r in results), 'Rendering regression detected'
    finally:
        browser.close()
