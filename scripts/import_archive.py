"""Import the fixed archive snapshot once; verify all subsequent builds locally."""
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urljoin
import hashlib
import json
import sys
import time

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / 'site'
manifest = json.loads((ROOT / 'archive-assets.json').read_text())

def valid(path, entry):
    if not path.is_file() or path.stat().st_size != entry['bytes']:
        return False
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(block)
    return digest.hexdigest() == entry['sha256']

def transfer(entry):
    path = (SITE / entry['path']).resolve()
    if not path.is_relative_to(SITE.resolve()):
        raise ValueError('Unsafe asset path')
    if valid(path, entry):
        return False
    if '--check' in sys.argv:
        raise RuntimeError(f"Missing or altered asset: {entry['path']}")
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(path.name + '.download')
    url = urljoin(manifest['origin'], entry['path']) + '?snapshot=' + entry['sha256']
    for attempt in range(3):
        try:
            request = Request(url, headers={'User-Agent': 'MES-Magazine-Archive-Mirror/1.0', 'Accept-Encoding': 'identity'})
            with urlopen(request, timeout=120) as response, temporary.open('wb') as output:
                for block in iter(lambda: response.read(1024 * 1024), b''):
                    output.write(block)
            if not valid(temporary, entry):
                raise RuntimeError(f"Asset checksum mismatch: {entry['path']}")
            temporary.replace(path)
            return True
        except Exception:
            temporary.unlink(missing_ok=True)
            if attempt == 2:
                raise
            time.sleep(2 * (attempt + 1))

if __name__ == '__main__':
    paths = [entry['path'] for entry in manifest['files']]
    if len(paths) != len(set(paths)):
        raise RuntimeError('Duplicate asset paths')
    imported = completed = 0
    with ThreadPoolExecutor(max_workers=6) as pool:
        futures = [pool.submit(transfer, entry) for entry in manifest['files']]
        for future in as_completed(futures):
            imported += int(future.result())
            completed += 1
            if completed % 25 == 0:
                print(f'Verified {completed}/{len(futures)} archive files', flush=True)
    print(f'All {completed} archive files verified; imported {imported}.', flush=True)
