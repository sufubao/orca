"""Local-only arm64 assembler. Reuse a verified same-version macOS runtime and mobile assets."""
import hashlib, json, os, plistlib, subprocess, tempfile
from pathlib import Path
root=Path.cwd()
lab=root.parent
assert root==Path(os.environ['LAB'])/'orca' and os.environ['ORCA_FORK_BUILD']=='1'
def run(*cmd):
    subprocess.run(cmd,check=True)
def get(*cmd):
    return subprocess.check_output(cmd,text=True).strip()
def clone(a,b):
    assert not b.exists() and b.resolve().is_relative_to(stage)
    run('/bin/cp','-cR',a,b)
original=Path(os.environ.get('ORCA_RUNTIME','/Applications/Orca.app'))
run('codesign','--verify','--deep','--strict','-R=anchor apple generic and certificate leaf[subject.OU] = "6CX3WHS9HZ"',original)
orig=original/'Contents'
meta=plistlib.loads((orig/'Info.plist').read_bytes())
assert meta['CFBundleIdentifier']=='com.stablyai.orca'
assert meta['CFBundleShortVersionString']==json.loads(Path('package.json').read_text())['version']=='1.4.313'
assert any(b'Personal Orca uses manual builds only' in x.read_bytes() for x in Path('out/main').rglob('*.js'))
stage=Path(tempfile.mkdtemp(prefix='takeover-',dir=lab))
print(stage,flush=True)
os.umask(0o022)
bundle=stage/'Orca.app'
c=bundle/'Contents'
r=c/'Resources'
r.mkdir(parents=True)
for x in ['MacOS','Frameworks','Helpers','PkgInfo']:
    clone(orig/x,c/x)
for f in (orig/'Resources').iterdir():
    if f.name not in ['app.asar','app.asar.unpacked','app-update.yml','node-compile-cache','orca-local-build.json']:
        clone(f,r/f.name)
with tempfile.TemporaryDirectory(dir=stage) as temp:
    inp=Path(temp)
    (inp/'out').mkdir()
    for part in ['main','preload','renderer','cli','shared','package.json']:
        clone(Path('out')/part,inp/'out'/part)
    unpacked=orig/'Resources/app.asar.unpacked'
    clone(unpacked/'out/mobile-web',inp/'out/mobile-web')
    clone(unpacked/'resources',inp/'resources')
    clone(Path('LICENSE'),inp/'LICENSE')
    archive=r/'app.asar'
    run('node','-e','require("fs").writeFileSync(process.argv[2],require("@electron/asar").extractFile(process.argv[1],"package.json"))',orig/'Resources/app.asar',inp/'package.json')
    run('node_modules/.bin/asar','pack',inp,archive,'--unpack-dir','{out,resources}')
    header=get('node','-e','console.log(require("node:crypto").createHash("sha256").update(require("@electron/asar").getRawHeader(process.argv[1]).headerString).digest("hex"))',archive)
    meta['ElectronAsarIntegrity']={'Resources/app.asar':dict(algorithm='SHA256',hash=header)}
    (c/'Info.plist').write_bytes(plistlib.dumps(meta))
assert (r/'app.asar.unpacked/out/cli').is_dir() and (r/'app.asar.unpacked/resources').is_dir()
manifest=json.loads((r/'orcad-template/orcad-template.json').read_text())
for key,rel in manifest['packagedCommonPaths'].items():
    p=r/rel
    assert p.resolve().is_relative_to(r)
    assert hashlib.sha256(p.read_bytes()).hexdigest()==manifest['commonSha256'][key],rel
print('shared assets verified',len(manifest['packagedCommonPaths']))
run('node','-e','require("./config/scripts/desktop-distribution/runtime-verification/verify-packaged-mobile-web-bundle.cjs").assertMobileWebBundleBuilt(process.argv[1])',r/'app.asar.unpacked/out/mobile-web')
local=json.loads((orig/'Resources/orca-local-build.json').read_text())
local.update(commit=get('git','rev-parse','HEAD'),buildId='1.4.313-personal-'+header[:16]+'-arm64')
(r/'orca-local-build.json').write_text(json.dumps(local,indent=2))
run('codesign','--force','--sign','-','--timestamp=none',bundle)
run('codesign','--verify','--deep','--strict',bundle)
run(r/'bin/orca','--version')
print('PASS',bundle)
