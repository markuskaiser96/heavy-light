// Draws build/icon.svg into the pictures the installers use: `npm run icon`.
// macOS wants the tile smaller than the canvas with clear space around it, Windows wants it to fill the canvas.
const { app, BrowserWindow } = require('electron')
const { mkdtempSync, readFileSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')

/** Place and corner radius of the tile on the canvas of 1024. */
const TILES = {
  'icon-mac.png': { x: 100, y: 100, width: 824, height: 824, rx: 185 },
  'icon-win.png': { x: 0, y: 0, width: 1024, height: 1024, rx: 180 }
}

app.whenReady().then(async () => {
  const svg = readFileSync(join(__dirname, 'icon.svg'), 'utf8').replace('<svg ', '<svg width="1024" height="1024" style="display:block" ')
  const html = join(mkdtempSync(join(tmpdir(), 'heavylight-icon-')), 'icon.html')
  writeFileSync(html, `<!doctype html><body style="margin:0;background:transparent">${svg}</body>`)
  const window = new BrowserWindow({ width: 1024, height: 1024, show: false, frame: false, transparent: true, useContentSize: true })
  await window.loadFile(html)
  for (const [file, tile] of Object.entries(TILES)) {
    await window.webContents.executeJavaScript(`for (const [k, v] of Object.entries(${JSON.stringify(tile)})) document.getElementById('tile').setAttribute(k, v)`)
    await new Promise((done) => setTimeout(done, 300))
    const image = await window.webContents.capturePage()
    writeFileSync(join(__dirname, file), image.resize({ width: 1024, height: 1024, quality: 'best' }).toPNG())
  }
  app.quit()
})
