from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from hashlib import sha256
import json, sys
from tempfile import mkdtemp

root = Path('docs')
version = json.loads(Path('package.json').read_text())['version']
files = sorted(p.name for p in root.iterdir())
assert all((root / name).is_file() and not (root / name).is_symlink() for name in files)
dest = Path('outputs')
dest.mkdir(exist_ok=True)
archive = dest / ('Pip-and-Row-' + version + '.zip')
with ZipFile(archive, 'x') as out:
    for name in files:
        out.writestr(ZipInfo(name), (root / name).read_bytes(), compress_type=ZIP_DEFLATED)
stage = Path(mkdtemp(prefix='package-',dir='private'))
with ZipFile(archive) as zf:
    assert zf.namelist() == files and zf.testzip() is None
    for item in zf.infolist():
        assert Path(item.filename).name == item.filename
        assert not item.is_dir() and item.file_size < 1000000
        assert (item.external_attr >> 16) & 0o170000 != 0o120000
        assert zf.read(item) == (root / item.filename).read_bytes()
        (stage / item.filename).write_bytes(zf.read(item))
print(archive,sha256(archive.read_bytes()).hexdigest(),file=sys.stderr)
print(stage)
