"""Run the Party Ledger rules tests in a headless browser.

    pip install playwright && playwright install chromium
    python3 tests/run.py

Prints each failure and exits non-zero if any test fails.
"""
import asyncio, functools, http.server, os, sys, threading

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    h = functools.partial(Quiet, directory=ROOT)
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), h)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


async def main():
    from playwright.async_api import async_playwright
    s = serve()
    url = f'http://127.0.0.1:{s.server_address[1]}/tests.html'
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        errors = []
        pg.on('pageerror', lambda e: errors.append(str(e)))
        # the test copy never talks to Firebase or Google; skip loading their code
        await pg.route('**/gstatic.com/**', lambda r: r.abort())
        await pg.goto(url)
        await pg.wait_for_function('window.__results', timeout=60000)
        r = await pg.evaluate('window.__results')
        await b.close()
    if r.get('error'):
        print('The site did not load in test mode.', *errors, sep='\n')
        return 2
    group = None
    for t in r['results']:
        if t['ok']:
            continue
        if t['group'] != group:
            group = t['group']
            print(f'\n{group}')
        print(f"  FAIL  {t['name']}\n        {t['err']}")
    print(f"\n{r['total'] - r['failed']} passed, {r['failed']} failed")
    if errors:
        print('Page errors:', *errors, sep='\n  ')
    return 1 if r['failed'] else 0


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
