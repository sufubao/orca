const { _electron } = require('playwright')
const fs = require('node:fs')
const { join } = require('node:path')
const assert = require('node:assert/strict')
const lab = process.env.LAB
const stage = process.argv[2]
assert.match(stage, /^takeover-[a-z0-9_-]+$/)
const base = fs.mkdtempSync(join(lab, 'smoke-'))
const home = join(base, 'home')
const profile = join(base, 'profile')
for (const path of [home, profile, join(base, 'tmp')]) fs.mkdirSync(path, { mode: 0o700 })
async function run() {
  const child = await _electron.launch({
    executablePath: join(lab, stage, 'Orca.app/Contents/MacOS/Orca'),
    cwd: home,
    timeout: 22000,
    env: {
      HOME: home,
      CFFIXED_USER_HOME: home,
      USER: process.env.USER,
      LOGNAME: process.env.USER,
      PATH: '/usr/bin:/bin:/usr/sbin:/sbin',
      TMPDIR: join(base, 'tmp') + '/',
      LANG: 'en_US.UTF-8',
      SHELL: '/bin/bash',
      ORCA_E2E_HOME_DIR: home,
      ORCA_E2E_USER_DATA_DIR: profile,
      ORCA_BACKGROUND_LAUNCH: '1',
      ORCA_E2E_HEADLESS: '1',
      ORCA_E2E_ENFORCE_SINGLE_INSTANCE_LOCK: '1',
      ORCA_DISABLE_MACOS_LOGIN_SHELL: '1',
      ORCA_DISABLE_BUN_AOT_RUNTIME: '1',
      ORCA_DISABLE_AGENT_BROWSER_SWEEP: '1',
      ORCA_TELEMETRY_DISABLED: '1',
      DO_NOT_TRACK: '1'
    },
    args: [
      '--use-mock-keychain',
      '--disable-background-networking',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost',
      '--user-data-dir=' + profile
    ]
  })
  try {
    const win = await child.firstWindow({ timeout: 25000 })
    const info = await child.evaluate(({ app, BrowserWindow }) => ({
      name: app.getName(),
      version: app.getVersion(),
      home: app.getPath('home'),
      profile: app.getPath('userData'),
      session: app.getPath('sessionData'),
      hidden: BrowserWindow.getAllWindows().every((w) => !w.isVisible()),
      locked: app.hasSingleInstanceLock(),
      packaged: app.isPackaged
    }))
    console.log(info)
    assert.equal(info.home, home)
    assert.equal(info.profile, profile)
    assert(info.session.startsWith(base + '/') && info.packaged && info.hidden && info.locked)
    assert.equal(info.version, '1.4.313')
    await win.waitForFunction(
      () => window.api?.updater && document.body.innerText.length > 10,
      undefined,
      { timeout: 20000 }
    )
    const data = await win.evaluate(async () => ({
      version: await window.api.updater.getVersion(),
      releaseCount: (await window.api.updater.listBuilds('stable')).builds.length,
      chars: document.body.innerText.length
    }))
    console.log(data)
    assert.equal(data.version, info.version)
    assert.equal(data.releaseCount, 0)
    const cdp = await win.context().newCDPSession(win)
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' })
    fs.writeFileSync(join(base, 'ui.png'), Buffer.from(shot.data, 'base64'))
    console.log('PASS smoke', base)
  } finally {
    await child.close()
  }
}
run().catch((e) => {
  console.log(e.name, String(e.message).slice(0, 420))
  process.exitCode = 1
})
