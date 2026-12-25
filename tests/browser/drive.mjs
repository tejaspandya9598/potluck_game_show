// Drives headless Brave over its DevTools port. Every page gets its own storage, like a separate phone.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export { wait };
export async function launch() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xmas-browser-'));
  const proc = spawn(process.env.BROWSER_BIN || 'brave', ['--headless=new', '--hide-scrollbars', '--mute-audio', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-first-run', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const url = await new Promise((ok, no) => { let s = ''; const t = setTimeout(() => no(new Error('The browser did not start: ' + s.slice(-300))), 15000); proc.stderr.on('data', (d) => { s += d; const m = /ws:\/\/\S+/.exec(s); if (m) { clearTimeout(t); ok(m[0]); } }); });
  const ws = new WebSocket(url); await new Promise((r) => { ws.onopen = r; }); let id = 0; const waiting = new Map(); const pages = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data); if (d.id) { const w = waiting.get(d.id); waiting.delete(d.id); if (w) (d.error ? w.no(new Error(w.method + ': ' + d.error.message)) : w.ok(d.result)); return; }
    const p = pages.get(d.sessionId); if (!p) return;
    if (d.method === 'Runtime.exceptionThrown') p.errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') p.errors.push(d.params.args.map((a) => a.value ?? a.description).join(' '));
    if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error' && !/favicon/.test(d.params.entry.url || '')) p.errors.push(d.params.entry.text + ' ' + (d.params.entry.url || ''));
  };
  const cmd = (method, params = {}, sessionId) => new Promise((ok, no) => { const n = ++id; const t = setTimeout(() => { waiting.delete(n); no(new Error(method + ' took too long')); }, 20000); waiting.set(n, { method, ok: (v) => { clearTimeout(t); ok(v); }, no: (e) => { clearTimeout(t); no(e); } }); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });
  async function page({ url: to, width = 390, height = 844, touch = true, scale = 1, name = 'page' }) {
    const { browserContextId } = await cmd('Target.createBrowserContext'); const { targetId } = await cmd('Target.createTarget', { url: 'about:blank', browserContextId, width, height }); const { sessionId } = await cmd('Target.attachToTarget', { targetId, flatten: true });
    const c = (m, p) => cmd(m, p, sessionId); const P = { name, errors: [] }; pages.set(sessionId, P);
    await c('Runtime.enable'); await c('Log.enable'); await c('Page.enable'); await c('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: touch }); if (touch) await c('Emulation.setTouchEmulationEnabled', { enabled: true }); await c('Emulation.setFocusEmulationEnabled', { enabled: true });
    P.eval = async (js) => { const r = await c('Runtime.evaluate', { expression: typeof js === 'function' ? '(' + js + ')()' : js, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(name + ': ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text)); return r.result.value; };
    P.wait = async (js, what = js, ms = 6000) => { const end = Date.now() + ms; let v; while (Date.now() < end) { v = await P.eval(js).catch(() => null); if (v) return v; await wait(40); } await P.shot('shots/stuck-' + name + '.png').catch(() => {}); throw new Error(name + ' never got to: ' + what + '\n' + (await P.eval('document.body.innerText.slice(0,400)').catch(() => ''))); };
    P.goto = async (u) => { await c('Page.navigate', { url: u }); await P.wait('document.readyState==="complete"', 'page loaded'); };
    // A real tap at the middle of the element. Fails if something else covers it.
    P.click = async (sel) => {
      const at = await P.wait(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();const x=r.x+r.width/2,y=r.y+r.height/2;const h=document.elementFromPoint(x,y);return r.width&&h&&(e===h||e.contains(h)||h.contains(e))?{x,y}:null})()`, 'something tappable at ' + sel);
      if (touch) { await c('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] }); await c('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); } else for (const type of ['mousePressed', 'mouseReleased']) await c('Input.dispatchMouseEvent', { type, ...at, button: 'left', clickCount: 1 });
    };
    P.hold = async (sel, ms, slide = 0) => { const at = await P.eval(`(()=>{const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`); await c('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] }); if (slide) await c('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: at.x, y: at.y + slide }] }); await wait(ms); await c('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
    P.type = async (sel, s) => { await P.eval(`document.querySelector(${JSON.stringify(sel)}).focus()`); await c('Input.insertText', { text: s }); };
    P.text = (sel = 'body') => P.eval(`(document.querySelector(${JSON.stringify(sel)})||{innerText:''}).innerText`);
    P.shot = async (file) => { fs.mkdirSync(path.dirname(file), { recursive: true }); const r = await c('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); };
    P.jpeg = async () => { const r = await c('Page.captureScreenshot', { format: 'jpeg', quality: 93, optimizeForSpeed: true }); return Buffer.from(r.data, 'base64'); };
    P.fps = (ms = 1500) => P.eval(`new Promise(r=>{let n=0;const s=performance.now();(function f(){n++;performance.now()-s<${ms}?requestAnimationFrame(f):r(Math.round(n/${ms}*1000))})()})`);
    // Text cut off by its own box, or tappable things off the edge or too small for a thumb.
    P.layout = (min = 0) => P.eval(`(()=>{const out=[];const W=innerWidth,H=innerHeight;document.querySelectorAll('body *').forEach(e=>{const cs=getComputedStyle(e);if(cs.visibility==='hidden'||cs.display==='none'||+cs.opacity===0||e.closest('[data-loose]')||e.ownerSVGElement)return;const own=[...e.childNodes].some(n=>n.nodeType===3&&n.nodeValue.trim());const r=e.getBoundingClientRect();if(!r.width||!r.height)return;const id=e.tagName.toLowerCase()+'.'+String(e.className.baseVal??e.className).trim().replace(/\\s+/g,'.')+' "'+e.textContent.trim().slice(0,30)+'"';if(own&&cs.display!=='inline'&&(e.scrollWidth>e.clientWidth+2&&e.clientWidth||e.scrollHeight>e.clientHeight+6&&cs.overflowY==='hidden'))out.push('cut off: '+id);if(own&&(r.right>W+2||r.left<-2))out.push('off the side: '+id);if(${min}&&W<500&&e.matches('button')&&!e.disabled&&e.closest('.body')){const h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);if(!h||!(e.contains(h)||h.contains(e)))out.push('covered or off the page: '+id);}if(${min}&&e.matches('button,[data-act]')&&(r.height<${min}-1||r.width<${min}-1))out.push('too small: '+id+' '+Math.round(r.width)+'x'+Math.round(r.height))});if(document.documentElement.scrollWidth>W+2)out.push('page scrolls sideways');return [...new Set(out)]})()`);
    P.close = () => cmd('Target.closeTarget', { targetId }); if (to) await P.goto(to); return P;
  }
  return { page, close: async () => { try { ws.close(); } catch { /* gone */ } proc.kill('SIGKILL'); await wait(150); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); } };
}
