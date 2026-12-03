# Real Chromium layout, with a representative host font rule on spans.
# This is a local fixture, not a live ChatGPT browser test.
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
css=(Path(__file__).resolve().parents[1] / 'composer-progress.css').read_text(encoding='utf-8')
html='''<section class="ctp-progress"><div class="ctp-summary"><span class="ctp-status">Working</span><span class="ctp-time">23s</span><span class="ctp-percent">66%</span></div><ul class="ctp-list"><li class="ctp-task"><span class="ctp-icon">x</span><span class="ctp-task-title">Verify files</span><span class="ctp-task-track"></span><span class="ctp-task-percent">100%</span><span class="ctp-task-count">70/70</span><span class="ctp-time">23s</span></li></ul></section>'''
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CTP_BROWSER_PATH'),headless=True)
    page=browser.new_page()
    result=[]
    for width in [960,360]:
        page.set_content('<style>html{font-size:16px} body{width:'+str(width)+'px;margin:0} span{font-size:18px}'+css+'</style>'+html)
        for selector in ['.ctp-task-percent','.ctp-task-count']:
            x=page.locator(selector).evaluate('(e)=>({text:e.textContent,client:e.clientWidth,scroll:e.scrollWidth})')
            result.append((width,selector,x))
    browser.close()
    for item in result: print(item)
    assert all(x['client']>=x['scroll'] for _,_,x in result), 'Metric clipped'
