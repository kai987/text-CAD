"""Verify README links and release bundle names without downloading CAD or LFS files."""
from pathlib import Path
import posixpath
import re
import subprocess
import sys
from urllib.parse import unquote, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'tools'))
from package_release import MODELS

LANGUAGES = {'README.md': 'English', 'README.ja.md': '日本語', 'README.zh.md': '简体中文'}
RELEASE = 'https://github.com/kai987/text-CAD/releases/latest/download/'
VIEWER = 'https://kai987.github.io/text-CAD/?model='
# The sparse index lists files whose contents are not checked out.
tracked = set(subprocess.check_output(['git', 'ls-files', '-z']).decode().split('\0'))
targets = tracked | {str(p) for path in tracked for p in Path(path).parents}
errors = []


def check(path):
    text = Path(path).read_text(encoding='utf-8')
    links = set(re.findall(r'\]\(([^)]+)\)', text))
    for link in links:
        url = urlsplit(link)
        if url.scheme or not url.path:
            continue
        dest = posixpath.normpath(posixpath.join(posixpath.dirname(path), unquote(url.path)))
        if dest not in targets:
            errors.append(f'{path} links to missing path {dest}')
    selector = text.partition("\n\n")[2].partition("\n")[0]
    for other, language in LANGUAGES.items():
        switch = f'**{language}**' if other == Path(path).name else f'[{language}]({other})'
        if switch not in selector:
            errors.append(f'{path} is missing {switch} in its language selector')
    return links


for model, files in MODELS.items():
    for name in set(files) - tracked:
        errors.append(f'Missing {model} release file {name}')

# README.md is GitHub's default. Keep older English links fully readable.
if Path('README.en.md').read_bytes() != Path('README.md').read_bytes():
    errors.append('Copy README.md to README.en.md after editing the English overview.')

shared = None
for doc in LANGUAGES:
    links = check(doc)
    check(f'docs/guides/{doc}')
    required = {f'{VIEWER}{model}&view=3d' for model in MODELS} | {f'{RELEASE}{model}.zip' for model in MODELS}
    for link in required - links:
        errors.append(f'{doc} is missing {link}')
    common = links - set(LANGUAGES) - {f'docs/guides/{doc}'}
    if shared is None:
        shared = common
    elif shared != common:
        errors.append(f'{doc} and README.md disagree on {sorted(shared ^ common)}')

if errors:
    sys.exit('\n'.join(errors))
print(f'Checked {len(LANGUAGES)} READMEs, their guides and {len(MODELS)} model packages.')
