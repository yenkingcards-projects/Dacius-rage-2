// A tiny pretend browser for tests. No install needed: it is this one file.
// It has a page (tags, selectors, events), a clock you drive by hand, localStorage, sound that does
// nothing, and 2D canvases that throw where Safari throws (negative radius, NaN gradient, empty picture).
// If @napi-rs/canvas can be found the canvases draw real pixels; if not, they only count what was drawn.
//
//   import { boot } from './minidom.mjs';
//   const page = await boot({ html: 'index.html', search: '?debug', width: 390, height: 844 });
//   await page.open('js/main.js');  // load the game
//   await page.run(5);              // five seconds of game time, at 60 frames a second
//   page.errors                     // everything that broke, with stacks
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let napi = null;
if (!process.env.NO_PIXELS) for (const base of [import.meta.url, process.env.CANVAS_DEPS && pathToFileURL(process.env.CANVAS_DEPS.replace(/\/?$/, '/')), 'file:///opt/node-tools/']) {
  if (napi || !base) continue;
  try { napi = createRequire(base)('@napi-rs/canvas'); } catch { /* counting only */ }
}
export const pixels = !!napi;

const VOID = new Set('area base br col embed hr img input link meta source track wbr path circle rect line ellipse polygon polyline stop use'.split(' '));
const RAW = new Set(['script', 'style', 'textarea', 'title']);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', times: '×', middot: '·', hellip: '…', rsquo: '’', larr: '←', rarr: '→' };
const unesc = s => s.includes('&') ? s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m) : s;
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const camel = s => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const kebab = s => s.replace(/[A-Z]/g, c => '-' + c.toLowerCase());
const err = (name, msg) => { const e = new Error(msg); e.name = name; return e; };

// ---------- events
export class Event {
  constructor(type, o = {}) { this.type = type; this.bubbles = !!o.bubbles; this.cancelable = o.cancelable !== false; this.defaultPrevented = false; this.isTrusted = false; this.timeStamp = clock.t; this.target = this.currentTarget = null; for (const k in o) if (!(k in this)) this[k] = o[k]; }
  preventDefault() { if (this.cancelable) this.defaultPrevented = true; }
  stopPropagation() { this._stop = true; }
  stopImmediatePropagation() { this._stop = this._now = true; }
  composedPath() { return this._path || []; }
}
class UIEvent extends Event { constructor(t, o = {}) { super(t, { clientX: 0, clientY: 0, pageX: o.clientX || 0, pageY: o.clientY || 0, screenX: 0, screenY: 0, movementX: 0, movementY: 0, offsetX: o.clientX || 0, offsetY: o.clientY || 0, button: 0, buttons: 0, pointerId: 1, pointerType: 'touch', isPrimary: true, pressure: .5, width: 20, height: 20, detail: 1, key: '', code: '', repeat: false, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, deltaX: 0, deltaY: 0, touches: [], targetTouches: [], changedTouches: [], ...o }); } getCoalescedEvents() { return []; } }
class CustomEvent extends Event { constructor(t, o = {}) { super(t, o); this.detail = o.detail ?? null; } }

export class EventTarget {
  addEventListener(type, fn, o) {
    if (!fn) return; const L = (this._l ??= {})[type] ??= [], cap = !!(o === true || o?.capture);
    if (L.some(l => l.fn === fn && l.cap === cap)) return;
    const l = { fn, cap, once: !!o?.once }; L.push(l); live.listeners++; o?.signal?.addEventListener('abort', () => this.removeEventListener(type, fn, o));
  }
  removeEventListener(type, fn, o) { const L = this._l?.[type]; if (!L) return; const cap = !!(o === true || o?.capture), i = L.findIndex(l => l.fn === fn && l.cap === cap); if (i >= 0) { L[i].gone = true; L.splice(i, 1); live.listeners--; } }
  _fire(e, phase) {
    e.currentTarget = this;
    for (const l of [...this._l?.[e.type] || []]) {
      if (l.gone || e._now || (phase === 1 && !l.cap) || (phase === 3 && l.cap)) continue;
      if (l.once) this.removeEventListener(e.type, l.fn, l.cap);
      guard(() => typeof l.fn === 'function' ? l.fn.call(this, e) : l.fn.handleEvent(e), 'on ' + e.type);
    }
    if (phase !== 1 && typeof this['on' + e.type] === 'function' && !e._now) guard(() => { if (this['on' + e.type](e) === false) e.preventDefault(); }, 'on' + e.type);
  }
  dispatchEvent(e) {
    e.target = this; const up = []; for (let n = this.parentNode; n; n = n.parentNode) up.push(n); if (this !== win && (up.length ? up.at(-1) === doc : this === doc)) up.push(win);
    e._path = [this, ...up]; for (const n of [...up].reverse()) if (!e._stop) n._fire(e, 1);
    if (!e._stop) this._fire(e, 2); if (e.bubbles) for (const n of up) { if (e._stop) break; n._fire(e, 3); }
    e.currentTarget = null; return !e.defaultPrevented;
  }
}

// ---------- page
export const live = { listeners: 0 };
let doc, win, observers = [];
const mutate = (type, target, x = {}) => {
  for (const ob of observers) for (const [root, o] of ob.on) if ((root === target || (o.subtree && root.contains(target))) && o[type]) { ob.q.push({ type, target, addedNodes: [], removedNodes: [], ...x }); if (!ob.due) { ob.due = true; queueMicrotask(() => { ob.due = false; const q = ob.q; ob.q = []; if (q.length) guard(() => ob.fn(q, ob), 'MutationObserver'); }); } }
};
class MutationObserver { constructor(fn) { this.fn = fn; this.on = new Map(); this.q = []; } observe(n, o) { if (o.attributeFilter) o = { ...o, attributes: true }; this.on.set(n, o); if (!observers.includes(this)) observers.push(this); } disconnect() { this.on.clear(); this.q = []; observers = observers.filter(o => o !== this); } takeRecords() { const q = this.q; this.q = []; return q; } }

class Node extends EventTarget {
  childNodes = []; parentNode = null;
  get parentElement() { return this.parentNode?.nodeType === 1 ? this.parentNode : null; }
  get ownerDocument() { return doc; }
  get isConnected() { let n = this; while (n.parentNode) n = n.parentNode; return n === doc; }
  get firstChild() { return this.childNodes[0] || null; } get lastChild() { return this.childNodes.at(-1) || null; }
  get nextSibling() { const c = this.parentNode?.childNodes; return c ? c[c.indexOf(this) + 1] || null : null; }
  get previousSibling() { const c = this.parentNode?.childNodes; return c ? c[c.indexOf(this) - 1] || null : null; }
  contains(n) { for (; n; n = n.parentNode) if (n === this) return true; return false; }
  getRootNode() { let n = this; while (n.parentNode) n = n.parentNode; return n; }
  hasChildNodes() { return this.childNodes.length > 0; }
  insertBefore(n, ref) {
    if (typeof n !== 'object' || !n) throw new TypeError('insertBefore: not a node');
    if (n.nodeType === 11) { for (const c of [...n.childNodes]) this.insertBefore(c, ref); return n; }
    if (n.contains(this)) throw err('HierarchyRequestError', 'a node cannot hold itself');
    if (ref && ref.parentNode !== this) throw err('NotFoundError', 'the reference node is not a child');
    n.parentNode?.removeChild(n); const i = ref ? this.childNodes.indexOf(ref) : this.childNodes.length; this.childNodes.splice(i, 0, n); n.parentNode = this; mutate('childList', this, { addedNodes: [n] });
    if (n.nodeType === 1 && this.isConnected) n._joined?.(); return n;
  }
  appendChild(n) { return this.insertBefore(n, null); }
  removeChild(n) { const i = this.childNodes.indexOf(n); if (i < 0) throw err('NotFoundError', 'removeChild: not a child'); this.childNodes.splice(i, 1); n.parentNode = null; if (doc?.activeElement && n.contains(doc.activeElement)) doc.activeElement = doc.body; mutate('childList', this, { removedNodes: [n] }); return n; }
  replaceChild(a, b) { this.insertBefore(a, b); return this.removeChild(b); }
  append(...a) { for (const x of a) this.appendChild(x?.nodeType ? x : new Text(String(x))); }
  prepend(...a) { const f = this.firstChild; for (const x of a) this.insertBefore(x?.nodeType ? x : new Text(String(x)), f); }
  replaceChildren(...a) { while (this.childNodes.length) this.removeChild(this.lastChild); this.append(...a); }
  remove() { this.parentNode?.removeChild(this); }
  before(...a) { for (const x of a) this.parentNode?.insertBefore(x?.nodeType ? x : new Text(String(x)), this); }
  after(...a) { const r = this.nextSibling, p = this.parentNode; for (const x of a) p?.insertBefore(x?.nodeType ? x : new Text(String(x)), r); }
  replaceWith(...a) { this.before(...a); this.remove(); }
  get textContent() { return this.childNodes.map(c => c.nodeType === 8 ? '' : c.textContent).join(''); }
  set textContent(v) { while (this.childNodes.length) this.removeChild(this.lastChild); v = v == null ? '' : String(v); if (v) this.appendChild(new Text(v)); }
  get innerText() { return this.textContent; } set innerText(v) { this.textContent = v; }
  get children() { return coll(this.childNodes.filter(c => c.nodeType === 1)); }
  get childElementCount() { return this.children.length; }
  get firstElementChild() { return this.children[0] || null; } get lastElementChild() { return this.children.at(-1) || null; }
  querySelectorAll(s) { const T = compile(s), out = []; const walk = n => { for (const c of n.childNodes) if (c.nodeType === 1) { if (T.some(t => hit(c, t, t.length - 1, this))) out.push(c); walk(c); } }; walk(this); return coll(out); }
  querySelector(s) { const T = compile(s); const walk = n => { for (const c of n.childNodes) if (c.nodeType === 1) { if (T.some(t => hit(c, t, t.length - 1, this))) return c; const r = walk(c); if (r) return r; } return null; }; return walk(this); }
  getElementsByTagName(t) { return this.querySelectorAll(t); } getElementsByClassName(c) { return this.querySelectorAll('.' + c.trim().split(/\s+/).join('.')); }
  cloneNode(deep) { const n = this._clone(); if (deep) for (const c of this.childNodes) n.appendChild(c.cloneNode(true)); return n; }
}
const coll = a => { a.item = i => a[i] || null; return a; };
class Text extends Node { nodeType = 3; nodeName = '#text'; constructor(s) { super(); this._s = s; } get textContent() { return this._s; } set textContent(v) { this._s = String(v); mutate('characterData', this); } get data() { return this._s; } set data(v) { this.textContent = v; } get nodeValue() { return this._s; } set nodeValue(v) { this.textContent = v; } get length() { return this._s.length; } _clone() { return new Text(this._s); } }
class Comment extends Text { nodeType = 8; nodeName = '#comment'; _clone() { return new Comment(this._s); } }
class Fragment extends Node { nodeType = 11; _clone() { return new Fragment(); } get innerHTML() { return this.childNodes.map(ser).join(''); } set innerHTML(h) { this.replaceChildren(); parse(h, this); } }

const styleOf = el => {
  const m = new Map(), read = s => { m.clear(); for (const d of s.split(/;(?![^(]*\))/)) { const i = d.indexOf(':'); if (i > 0) m.set(d.slice(0, i).trim(), d.slice(i + 1).trim()); } }, write = () => { el._a.style = [...m].map(([k, v]) => k + ':' + v).join(';'); mutate('attributes', el, { attributeName: 'style' }); };
  const api = { setProperty(k, v) { v === '' || v == null ? m.delete(k) : m.set(k, String(v)); write(); }, getPropertyValue: k => m.get(k) || '', removeProperty(k) { const v = m.get(k) || ''; m.delete(k); write(); return v; }, _read: read };
  return new Proxy(api, { get: (t, k) => typeof k === 'symbol' || k in t ? t[k] : k === 'cssText' ? el._a.style || '' : k === 'length' ? m.size : m.get(kebab(k)) || '', set: (t, k, v) => { if (k === 'cssText') { read(String(v)); write(); } else t.setProperty(kebab(k), v); return true; } });
};
class ClassList { constructor(el) { this.el = el; } get _s() { return (this.el._a.class || '').split(/\s+/).filter(Boolean); } _w(a) { const v = a.join(' '); if (v !== (this.el._a.class || '')) this.el.setAttribute('class', v); } get length() { return this._s.length; } get value() { return this.el._a.class || ''; } add(...c) { for (const x of c) if (!x || /\s/.test(x)) throw err('SyntaxError', 'classList.add: bad class ' + JSON.stringify(x)); this._w([...new Set([...this._s, ...c.map(String)])]); } remove(...c) { this._w(this._s.filter(x => !c.includes(x))); } contains(c) { return this._s.includes(c); } toggle(c, f) { const on = f === undefined ? !this.contains(c) : !!f; on ? this.add(c) : this.remove(c); return on; } replace(a, b) { if (!this.contains(a)) return false; this.remove(a); this.add(b); return true; } [Symbol.iterator]() { return this._s[Symbol.iterator](); } forEach(f) { this._s.forEach(f); } }

class Element extends Node {
  nodeType = 1; scrollTop = 0; scrollLeft = 0;
  constructor(tag, ns) { super(); this._t = tag; this._a = {}; this.namespaceURI = ns || 'http://www.w3.org/1999/xhtml'; }
  get tagName() { return this.namespaceURI.endsWith('svg') ? this._t : this._t.toUpperCase(); } get nodeName() { return this.tagName; } get localName() { return this._t; }
  _clone() { const n = make(this._t, this.namespaceURI); for (const k in this._a) n.setAttribute(k, this._a[k]); return n; }
  getAttribute(k) { return this._a[k] ?? null; } hasAttribute(k) { return k in this._a; } getAttributeNames() { return Object.keys(this._a); } get attributes() { return Object.entries(this._a).map(([name, value]) => ({ name, value })); }
  setAttribute(k, v) { v = String(v); const old = this._a[k]; this._a[k] = v; if (k === 'style') this._style?._read(v); if (k === 'width' || k === 'height') this._size?.(); mutate('attributes', this, { attributeName: k, oldValue: old }); }
  setAttributeNS(_, k, v) { this.setAttribute(k, v); }
  removeAttribute(k) { if (k in this._a) { delete this._a[k]; if (k === 'style') this._style?._read(''); mutate('attributes', this, { attributeName: k }); } }
  toggleAttribute(k, f) { const on = f === undefined ? !(k in this._a) : f; on ? this.setAttribute(k, '') : this.removeAttribute(k); return on; }
  get id() { return this._a.id || ''; } set id(v) { this.setAttribute('id', v); }
  get className() { return this._a.class || ''; } set className(v) { this.setAttribute('class', v); }
  get classList() { return this._cl ??= new ClassList(this); } set classList(v) { this.className = v; }
  get style() { if (!this._style) { this._style = styleOf(this); this._style._read(this._a.style || ''); } return this._style; } set style(v) { this.setAttribute('style', v); }
  get dataset() { return this._d ??= new Proxy({}, { get: (_, k) => typeof k === 'symbol' ? undefined : this._a['data-' + kebab(k)], set: (_, k, v) => { this.setAttribute('data-' + kebab(k), v); return true; }, has: (_, k) => 'data-' + kebab(String(k)) in this._a, deleteProperty: (_, k) => { this.removeAttribute('data-' + kebab(k)); return true; }, ownKeys: () => Object.keys(this._a).filter(k => k.startsWith('data-')).map(k => camel(k.slice(5))), getOwnPropertyDescriptor: (_, k) => ({ enumerable: true, configurable: true, value: this._a['data-' + kebab(k)] }) }); }
  get innerHTML() { return (this.content || this).childNodes.map(ser).join(''); } set innerHTML(h) { const to = this.content || this; to.replaceChildren(); parse(String(h), to); }
  get outerHTML() { return ser(this); } set outerHTML(h) { const f = new Fragment(); parse(String(h), f); this.replaceWith(...f.childNodes.slice()); }
  insertAdjacentHTML(w, h) { const f = new Fragment(); parse(String(h), f); this.insertAdjacentElement(w, f); }
  insertAdjacentElement(w, n) { w === 'beforeend' ? this.appendChild(n) : w === 'afterbegin' ? this.insertBefore(n, this.firstChild) : w === 'beforebegin' ? this.parentNode.insertBefore(n, this) : this.parentNode.insertBefore(n, this.nextSibling); return n; }
  insertAdjacentText(w, s) { this.insertAdjacentElement(w, new Text(s)); }
  matches(s) { return compile(s).some(t => hit(this, t, t.length - 1, null)); }
  closest(s) { for (let n = this; n?.nodeType === 1; n = n.parentNode) if (n.matches(s)) return n; return null; }
  get nextElementSibling() { let n = this.nextSibling; while (n && n.nodeType !== 1) n = n.nextSibling; return n; } get previousElementSibling() { let n = this.previousSibling; while (n && n.nodeType !== 1) n = n.previousSibling; return n; }
  get hidden() { return 'hidden' in this._a; } set hidden(v) { this.toggleAttribute('hidden', !!v); }
  get disabled() { return 'disabled' in this._a; } set disabled(v) { this.toggleAttribute('disabled', !!v); }
  get checked() { return this._ck ?? 'checked' in this._a; } set checked(v) { this._ck = !!v; }
  get value() { return this._v ?? (this._t === 'select' ? (this.querySelector('option[selected]') || this.querySelector('option'))?.value ?? '' : this._t === 'option' ? this._a.value ?? this.textContent : this._t === 'textarea' ? this.textContent : this._a.value ?? (this._a.type === 'range' ? '50' : '')); } set value(v) { this._v = String(v); }
  get tabIndex() { return +(this._a.tabindex ?? (/^(button|a|input|select|textarea)$/.test(this._t) ? 0 : -1)); } set tabIndex(v) { this.setAttribute('tabindex', v); }
  // Every box is as big as the page unless layout(el) says otherwise. A box inside something hidden has no size.
  getBoundingClientRect() { const r = this._shown() && this.isConnected ? page.layout(this) || {} : { width: 0, height: 0 }, x = r.x || 0, y = r.y || 0, w = r.width ?? win.innerWidth, h = r.height ?? win.innerHeight; return { x, y, left: x, top: y, width: w, height: h, right: x + w, bottom: y + h, toJSON() { return this; } }; }
  _shown() { for (let n = this; n?.nodeType === 1; n = n.parentNode) if (n.hidden || n._style?.getPropertyValue('display') === 'none' || /display:\s*none/.test(n._a.style || '')) return false; return true; }
  getClientRects() { const r = this.getBoundingClientRect(); return r.width ? [r] : []; }
  get offsetWidth() { return Math.round(this.getBoundingClientRect().width); } get offsetHeight() { return Math.round(this.getBoundingClientRect().height); } get offsetLeft() { return this.getBoundingClientRect().left; } get offsetTop() { return this.getBoundingClientRect().top; } get offsetParent() { return this._shown() && this.isConnected ? this.parentElement : null; }
  get clientWidth() { return this.offsetWidth; } get clientHeight() { return this.offsetHeight; } get scrollWidth() { return this.offsetWidth; } get scrollHeight() { return this.offsetHeight; }
  scrollTo(a, b) { this.scrollTop = typeof a === 'object' ? a.top ?? this.scrollTop : b; } scrollBy() {} scrollIntoView() {} setPointerCapture() {} releasePointerCapture() {} hasPointerCapture() { return false; }
  focus() { const was = doc.activeElement; if (was === this) return; doc.activeElement = this; was?.dispatchEvent?.(new Event('blur')); this.dispatchEvent(new Event('focus')); } blur() { if (doc.activeElement === this) { doc.activeElement = doc.body; this.dispatchEvent(new Event('blur')); } } select() {}
  click() { if (this.disabled) return; if (this._t === 'input' && this._a.type === 'checkbox') this.checked = !this.checked; const go = this.dispatchEvent(new UIEvent('click', { bubbles: true })); if (this._t === 'input' && /checkbox|radio/.test(this._a.type)) { this.dispatchEvent(new Event('input', { bubbles: true })); this.dispatchEvent(new Event('change', { bubbles: true })); } return go; }
  animate(_, o) { const ms = typeof o === 'number' ? o : (o?.duration || 0) * (o?.iterations === Infinity ? 1e6 : o?.iterations || 1) + (o?.delay || 0); let end; const a = new EventTarget(); a.playState = 'running'; a.finished = new Promise(r => end = r); const done = () => { if (a.playState !== 'running') return; a.playState = 'finished'; end(a); a.dispatchEvent(new Event('finish')); }; const id = win.setTimeout(done, ms); Object.assign(a, { cancel() { win.clearTimeout(id); a.playState = 'idle'; }, finish() { win.clearTimeout(id); done(); }, play() {}, pause() {}, commitStyles() {}, currentTime: 0, onfinish: null }); (this._an ??= []).push(a); return a; }
  getAnimations() { return (this._an || []).filter(a => a.playState === 'running'); }
  requestFullscreen() { return Promise.resolve(); } attachShadow() { return this.shadowRoot = new Fragment(); }
  showModal() { this.setAttribute('open', ''); } show() { this.setAttribute('open', ''); } close() { this.removeAttribute('open'); this.dispatchEvent(new Event('close')); } get open() { return 'open' in this._a; } set open(v) { this.toggleAttribute('open', !!v); }
  play() { return Promise.resolve(); } pause() {} load() {} getTotalLength() { return 100; } getPointAtLength() { return { x: 0, y: 0 }; } getBBox() { return { x: 0, y: 0, width: 10, height: 10 }; }
}
for (const k of ['type', 'name', 'title', 'alt', 'rel', 'placeholder', 'min', 'max', 'step', 'download', 'target', 'for', 'lang', 'draggable']) Object.defineProperty(Element.prototype, k, { get() { return this._a[k] ?? ''; }, set(v) { this.setAttribute(k, v); }, configurable: true });
Object.defineProperty(Element.prototype, 'href', { get() { const h = this._a.href; return h == null ? '' : new URL(h, win.location.href).href; }, set(v) { this.setAttribute('href', v); } });
Object.defineProperty(Element.prototype, 'content', { get() { return this._t === 'meta' ? this._a.content ?? '' : undefined; }, set(v) { this.setAttribute('content', v); }, configurable: true });
class Template extends Element { constructor() { super('template'); this._f = new Fragment(); this._f.host = this; } get content() { return this._f; } cloneNode(d) { const n = super.cloneNode(); if (d) n.content.appendChild(this.content.cloneNode(true)); return n; } }
class Img extends Element { constructor() { super('img'); this.naturalWidth = this.naturalHeight = 0; this.complete = true; } get src() { return this._a.src || ''; } set src(v) { this.setAttribute('src', v); this._go(); } setAttribute(k, v) { super.setAttribute(k, v); if (k === 'src') this._go(); } _go() { const s = this._a.src; if (this._was === s) return; this._was = s; this.complete = false; this._p = load(s).then(b => { if (this._was !== s) return; this.complete = true; if (!b) { this.dispatchEvent(new Event('error')); return; } this._c = b; this.naturalWidth = b.width; this.naturalHeight = b.height; this.dispatchEvent(new Event('load')); }); busy(this._p); } decode() { return (this._p || Promise.resolve()).then(() => { if (!this._c) throw err('EncodingError', 'cannot decode ' + String(this._was).slice(0, 80)); }); } get width() { return +(this._a.width ?? this.naturalWidth); } set width(v) { this._a.width = String(v); } get height() { return +(this._a.height ?? this.naturalHeight); } set height(v) { this._a.height = String(v); } }
async function load(s) {
  try { const buf = s.startsWith('data:') ? (/;base64,/.test(s) ? Buffer.from(s.slice(s.indexOf(',') + 1), 'base64') : Buffer.from(decodeURIComponent(s.slice(s.indexOf(',') + 1)))) : blobs.get(s) || readFileSync(local(s)); if (!napi) return { width: 64, height: 64 }; return await napi.loadImage(buf); } catch { return null; }
}
const local = s => { const u = new URL(s, win.location.href); return u.protocol === 'file:' ? fileURLToPath(u) : path.join(ROOT, decodeURIComponent(u.pathname)); };
const blobs = new Map();

// ---------- canvas
export const draw = { calls: 0, by: {}, gradients: 0, images: 0, reads: 0, area: 0, canvases: new Set() };
const bad = (...n) => n.some(v => !Number.isFinite(+v));
const COLOR = /^(#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})|(rgb|hsl)a?\([^)]*\)|color(-mix)?\(.*\)|(ok)?l(ab|ch)\(.*\)|[a-z]+)$/i;
const okColor = c => { c = String(c).trim(); return COLOR.test(c) && !/NaN|undefined|null|Infinity/.test(c); };
const stop = g => { const add = g.addColorStop?.bind(g); g.addColorStop = (o, c) => { if (bad(o)) throw new TypeError('addColorStop: offset ' + o); if (o < 0 || o > 1) throw err('IndexSizeError', 'addColorStop: offset ' + o); if (!okColor(c)) throw err('SyntaxError', 'addColorStop: colour ' + c); add?.(o, c); }; return g; };
const src = (s, what) => { if (!s) throw new TypeError(what + ': the picture is ' + s); if (s instanceof Element) { if (s._t === 'canvas') { if (!s.width || !s.height) throw err('InvalidStateError', what + ': the canvas is empty (0 wide or high)'); if (!s._c) s.getContext('2d'); return s._c; } if (!s._c) return s.complete && s._was && !s.naturalWidth ? (() => { throw err('InvalidStateError', what + ': broken picture'); })() : null; return s._c; } if (s._c) return s._c; return s; };
const STRICT = {
  arc: (x, y, r, a, b) => { if (r < 0) throw err('IndexSizeError', 'arc: radius ' + r); return !bad(x, y, r, a, b); }, ellipse: (x, y, a, b) => { if (a < 0 || b < 0) throw err('IndexSizeError', 'ellipse: radius ' + a + ', ' + b); return !bad(x, y, a, b); }, arcTo: (a, b, c, d, r) => { if (r < 0) throw err('IndexSizeError', 'arcTo: radius ' + r); return !bad(a, b, c, d, r); },
  roundRect: (x, y, w, h, r) => { for (const v of [r ?? 0].flat()) if (v < 0) throw new RangeError('roundRect: radius ' + v); return !bad(x, y, w, h); },
  getImageData: (x, y, w, h) => { if (bad(x, y, w, h)) throw new TypeError('getImageData: ' + [x, y, w, h]); if (!Math.trunc(w) || !Math.trunc(h)) throw err('IndexSizeError', 'getImageData: size ' + w + ' x ' + h); draw.reads++; return true; }, createImageData: (w, h) => { if (typeof w === 'number' && (!w || !h)) throw err('IndexSizeError', 'createImageData: size ' + w + ' x ' + h); return true; },
};
// The drawing library keeps every source picture it was handed until the canvas is wiped at its plain scale (gigabytes in
// a minute for a game that never does). So every half second, between frames: read each used canvas, wipe it, put it back.
const wet = new Set(), dry = () => { if (page.frames % 30) return; for (const c of wet) { if (c._deep || !c._c.width || c._c.width * c._c.height > 4e6) continue; const g = c._c.getContext('2d'), w = c._c.width, h = c._c.height, m = g.getTransform(), d = g.getImageData(0, 0, w, h); g.resetTransform(); g.clearRect(0, 0, w, h); g.putImageData(d, 0, 0); g.setTransform(m); } wet.clear(); };
const DRAWS = new Set(['fill', 'stroke', 'fillRect', 'strokeRect', 'fillText', 'strokeText', 'drawImage', 'putImageData']);
function context(el) {
  const c = el._c, real = c?.getContext('2d'), st = { fillStyle: '#000000', strokeStyle: '#000000', globalAlpha: 1, globalCompositeOperation: 'source-over', lineWidth: 1, font: '10px sans-serif', textAlign: 'start', textBaseline: 'alphabetic', shadowBlur: 0, imageSmoothingEnabled: true }, T = {};
  const method = k => T[k] ??= (...a) => {
    if (STRICT[k] && !STRICT[k](...a) ) return;
    if (k === 'save') el._deep = (el._deep || 0) + 1; else if (k === 'restore') { if (el._deep) el._deep--; }
    if (k === 'createRadialGradient' || k === 'createLinearGradient' || k === 'createConicGradient') { if (bad(...a)) throw new TypeError(k + ': ' + a); if (k[6] === 'R' && (a[2] < 0 || a[5] < 0)) throw err('IndexSizeError', k + ': radius ' + a[2] + ', ' + a[5]); draw.gradients++; return stop(real ? real[k](...a) : {}); }
    if (k === 'drawImage') { a[0] = src(a[0], k); if (!a[0]) return; draw.images++; if (bad(...a.slice(1))) return; draw.area += Math.abs((a.length > 5 ? a[7] * a[8] : a.length > 3 ? a[3] * a[4] : a[0].width * a[0].height) || 0); }
    if (k === 'createPattern') { a[0] = src(a[0], k); return a[0] ? real ? real.createPattern(...a) : {} : null; }
    if (DRAWS.has(k)) { draw.calls++; el._n = (el._n || 0) + 1; if (real) wet.add(el); if (page.profile) { const w = page.profile === true ? k : k + ' ' + new Error().stack.split('\n')[2].trim().replace(/^at /, '').replace(/file:\/\/\S*\//, ''); draw.by[w] = (draw.by[w] || 0) + 1; } if (k === 'fillRect') draw.area += Math.abs(a[2] * a[3]) || 0; }
    if (real) { if (/^(fill|clip|stroke|isPointInPath)$/.test(k) && a[0]?._real) a[0] = a[0]._real; if (typeof real[k] !== 'function') return; return real[k](...a); }
    if (k === 'measureText') { const px = +(/([\d.]+)px/.exec(st.font)?.[1] || 10); return { width: String(a[0]).length * px * .55, actualBoundingBoxAscent: px * .7, actualBoundingBoxDescent: px * .2, fontBoundingBoxAscent: px * .9, fontBoundingBoxDescent: px * .2 }; }
    if (k === 'getImageData' || k === 'createImageData') { const [w, h] = typeof a[0] === 'object' ? [a[0].width, a[0].height] : k[0] === 'g' ? [a[2], a[3]] : a; return new ImageData(Math.abs(Math.trunc(w)), Math.abs(Math.trunc(h))); }
    if (k === 'getTransform') return new DOMMatrix(); if (k === 'getLineDash') return []; if (k.startsWith('isPoint')) return false;
  };
  const NAMES = new Set('save restore scale rotate translate transform setTransform resetTransform getTransform beginPath closePath moveTo lineTo bezierCurveTo quadraticCurveTo arc arcTo ellipse rect roundRect fill stroke clip isPointInPath isPointInStroke fillRect strokeRect clearRect fillText strokeText measureText drawImage createLinearGradient createRadialGradient createConicGradient createPattern createImageData getImageData putImageData setLineDash getLineDash reset'.split(' '));
  return new Proxy(st, { get: (t, k) => k === 'canvas' ? el : NAMES.has(k) ? method(k) : real && k in real ? (k === 'fillStyle' || k === 'strokeStyle' ? t[k] : real[k]) : t[k], has: (t, k) => k === 'filter' ? false : NAMES.has(k) || k in t || !!(real && k in real), set: (t, k, v) => {
    if (k === 'filter') return true; // Safari has no canvas filter: setting one does nothing there either
    if ((k === 'fillStyle' || k === 'strokeStyle' || k === 'shadowColor') && typeof v === 'string' && !okColor(v)) { page.badColors[v] ??= new Error().stack.split('\n').slice(2, 4).join(' ').replace(/file:\/\/\S*\//g, ''); return true; }
    t[k] = v; if (real) { try { real[k] = v; } catch { /* unknown to the renderer */ } if (k === 'fillStyle' && typeof v === 'string') t[k] = real[k]; } return true; } });
}
class Canvas extends Element {
  constructor() { super('canvas'); draw.canvases.add(new WeakRef(this)); }
  get width() { return Math.max(0, Math.trunc(+(this._a.width ?? 300)) || 0); } set width(v) { this._a.width = String(Math.trunc(v) || 0); this._size(); } get height() { return Math.max(0, Math.trunc(+(this._a.height ?? 150)) || 0); } set height(v) { this._a.height = String(Math.trunc(v) || 0); this._size(); }
  _size() { if (this.width * this.height > 16777216) page.fail(err('TooBig', `canvas ${this.width} x ${this.height} is over the iPhone limit (16.7 million pixels)`), 'canvas'); if (this._c) { this._c.width = Math.max(1, this.width); this._c.height = Math.max(1, this.height); } }
  getContext(k, o) { if (k !== '2d') return page.gl?.(this, k, o) || null; if (this._ctx) return this._ctx; if (napi) this._c = napi.createCanvas(Math.max(1, this.width), Math.max(1, this.height)); else this._c = null; if (!napi) this._c = { width: this.width, height: this.height, getContext: () => null }; return this._ctx = context(this); }
  toDataURL(...a) { if (!this._c) this.getContext('2d'); return napi && this.width && this.height ? this._c.toDataURL(...a) : 'data:image/png;base64,iVBORw0KGgo='; }
  toBlob(fn) { win.setTimeout(() => fn(new Blob([napi && this._c ? this._c.toBuffer('image/png') : ''], { type: 'image/png' })), 1); }
  captureStream() { return {}; } transferControlToOffscreen() { return this; } transferToImageBitmap() { return this; } convertToBlob() { return new Promise(r => this.toBlob(r)); }
  // How much of the picture is not one flat colour, 0 to 1 (needs real pixels; otherwise 1 once anything was drawn).
  shown() { if (!this._ctx) return 0; if (!napi) return this._n ? 1 : 0; const w = this.width, h = this.height; if (!w || !h) return 0; const d = this._c.getContext('2d').getImageData(0, 0, w, h).data, n = {}, step = Math.max(1, Math.floor(w * h / 20000)) * 4; let all = 0, top = 0; for (let i = 0; i < d.length; i += step) { const k = d[i + 3] < 8 ? 'none' : (d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4); n[k] = (n[k] || 0) + 1; all++; top = Math.max(top, n[k]); } return 1 - top / all; }
  png() { return this._c.toBuffer('image/png'); }
}
// Memory the live canvases hold, in megabytes. Safari on iPhone gives up around 380.
export const canvasMB = () => { globalThis.gc?.(); let b = 0; for (const r of draw.canvases) { const c = r.deref(); c ? b += c.width * c.height * 4 : draw.canvases.delete(r); } return Math.round(b / 1e5) / 10; };
class ImageDataStub { constructor(a, b, c) { if (typeof a === 'number') { this.width = a; this.height = b; this.data = new Uint8ClampedArray(a * b * 4); } else { this.data = a; this.width = b; this.height = c ?? a.length / 4 / b; } } }
const ImageData = napi?.ImageData || ImageDataStub;
const DOMMatrix = napi?.DOMMatrix || class { constructor(a = [1, 0, 0, 1, 0, 0]) { [this.a, this.b, this.c, this.d, this.e, this.f] = a; } translate() { return this; } scale() { return this; } rotate() { return this; } inverse() { return this; } multiply() { return this; } translateSelf() { return this; } scaleSelf() { return this; } rotateSelf() { return this; } transformPoint(p) { return p; } };
class Path2DStub { moveTo() {} lineTo() {} arc(x, y, r) { STRICT.arc(x, y, r, 0, 0); } rect() {} ellipse(...a) { STRICT.ellipse(...a); } roundRect() {} closePath() {} bezierCurveTo() {} quadraticCurveTo() {} addPath() {} arcTo() {} }

// ---------- html in and out
const make = (t, ns) => { t = String(t); const l = t.toLowerCase(); return l === 'canvas' ? new Canvas() : l === 'img' ? new Img() : l === 'template' ? new Template() : new Element(ns && ns.endsWith('svg') ? t : l, ns); };
const ser = n => n.nodeType === 3 ? esc(n._s) : n.nodeType === 8 ? `<!--${n._s}-->` : n.nodeType === 11 ? n.childNodes.map(ser).join('') : `<${n._t}${Object.entries(n._a).map(([k, v]) => ` ${k}="${v.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`).join('')}>` + (VOID.has(n._t) ? '' : n.childNodes.map(ser).join('') + `</${n._t}>`);
function parse(h, root) {
  const re = /<!--([\s\S]*?)-->|<!doctype[^>]*>|<\/([a-z][\w:-]*)\s*>|<([a-z][\w:-]*)((?:\s+[^\s=>\/"']+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?|\s*\/(?!>))*)\s*(\/?)>/gi; let at = 0, cur = root, m; const text = s => { if (s) cur.appendChild(new Text(unesc(s))); };
  while ((m = re.exec(h))) {
    text(h.slice(at, m.index)); at = re.lastIndex;
    if (m[1] !== undefined) cur.appendChild(new Comment(m[1]));
    else if (m[2]) { const t = m[2].toLowerCase(); let n = cur; while (n !== root && n._t?.toLowerCase() !== t) n = n.host || n.parentNode; if (n !== root) cur = n.parentNode; }
    else if (m[3]) {
      const svg = m[3].toLowerCase() === 'svg' || cur.namespaceURI?.endsWith('svg'), el = make(m[3], svg ? 'http://www.w3.org/2000/svg' : null); let a; const ar = /([^\s=>\/"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
      while ((a = ar.exec(m[4]))) if (!(a[1] in el._a)) { const v = unesc(a[2] ?? a[3] ?? a[4] ?? ''); el._a[a[1].toLowerCase() === 'viewbox' ? 'viewBox' : a[1]] = v; if (el instanceof Img && a[1] === 'src') el._go(); }
      if (cur._t === 'p' && /^(div|p|ul|ol|h\d|section|table)$/i.test(m[3])) cur = cur.parentNode; if (cur._t === 'li' && m[3] === 'li') cur = cur.parentNode; if (cur._t === 'option' && m[3] === 'option') cur = cur.parentNode;
      cur.appendChild(el); if (RAW.has(el._t)) { const e = h.toLowerCase().indexOf('</' + el._t, at), z = e < 0 ? h.length : e; if (z > at) el.appendChild(new Text(el._t === 'textarea' || el._t === 'title' ? unesc(h.slice(at, z)) : h.slice(at, z))); at = e < 0 ? h.length : h.indexOf('>', e) + 1; re.lastIndex = at; } else if (!VOID.has(el._t) && !(m[5] && svg)) cur = el instanceof Template ? el.content : el; else if (VOID.has(el._t) && svg && !m[5]) cur = el;
    }
  }
  text(h.slice(at));
}

// ---------- selectors
const cache = new Map();
function compile(s) {
  let c = cache.get(s); if (c) return c; const list = []; let i = 0; const fail = () => { throw err('SyntaxError', 'bad selector ' + JSON.stringify(s)); }; const name = () => { const m = /^(?:\\.|[\w\u00a0-\uffff-])+/.exec(s.slice(i)); if (!m) fail(); i += m[0].length; return m[0].replace(/\\(.)/g, '$1'); };
  const inside = () => { let d = 1, b = ++i; for (; d && i < s.length; i++) { if (s[i] === '(') d++; if (s[i] === ')') d--; } return s.slice(b, i - 1); };
  for (;;) {
    const chain = []; let comb = ''; while (/\s/.test(s[i])) i++; if (/[>+~]/.test(s[i])) { comb = s[i++]; while (/\s/.test(s[i])) i++; }
    for (;;) {
      const T = []; let any = false;
      for (; i < s.length && !/[\s,>+~]/.test(s[i]); any = true) {
        const ch = s[i]; if (ch === '*') i++; else if (ch === '#') { i++; const v = name(); T.push(e => e._a.id === v); } else if (ch === '.') { i++; const v = name(); T.push(e => e.classList.contains(v)); }
        else if (ch === '[') { const m = /^\[\s*([\w:-]+)\s*(?:([~|^$*]?=)\s*(?:"((?:\\.|[^"])*)"|'((?:\\.|[^'])*)'|([^\]\s"']+))\s*([is])?)?\s*\]/.exec(s.slice(i)); if (!m) fail(); i += m[0].length; const k = m[1], v = (m[3] ?? m[4] ?? m[5] ?? '').replace(/\\(.)/g, '$1'), o = m[2]; if (o && m[5] && !/^-?[a-z_\u00a0-\uffff][\w\u00a0-\uffff-]*$/i.test(m[5])) fail(); T.push(e => { const a = e._a[k]; return a !== undefined && (!o || (o === '=' ? a === v : o === '*=' ? !!v && a.includes(v) : o === '^=' ? !!v && a.startsWith(v) : o === '$=' ? !!v && a.endsWith(v) : o === '~=' ? a.split(/\s+/).includes(v) : a === v || a.startsWith(v + '-'))); }); }
        else if (ch === ':') { i++; if (s[i] === ':') fail(); const p = name(); let arg; if (s[i] === '(') arg = inside(); const sib = e => e.parentNode ? e.parentNode.children : [e];
          T.push(p === 'not' ? (C => e => !C.some(t => hit(e, t, t.length - 1, null)))(compile(arg)) : p === 'is' || p === 'where' ? (C => e => C.some(t => hit(e, t, t.length - 1, null)))(compile(arg)) : p === 'has' ? e => !!e.querySelector(':scope ' + arg) : p === 'scope' ? (e, r) => e === r : p === 'root' ? e => e === doc.documentElement : p === 'first-child' ? e => sib(e)[0] === e : p === 'last-child' ? e => sib(e).at(-1) === e : p === 'only-child' ? e => sib(e).length === 1 : p === 'empty' ? e => !e.childNodes.length : p === 'checked' ? e => e.checked : p === 'disabled' ? e => e.disabled : p === 'enabled' ? e => !e.disabled : p === 'focus' || p === 'focus-visible' ? e => doc.activeElement === e : p === 'hover' || p === 'active' ? () => false : p === 'nth-child' ? (([, a, b]) => e => { const n = sib(e).indexOf(e) + 1; return a ? (n - b) % a === 0 && (n - b) / a >= 0 : n === b; })(arg === 'odd' ? [0, 2, 1] : arg === 'even' ? [0, 2, 0] : /n/.test(arg) ? [0, +(/^\s*([+-]?\d*)n/.exec(arg)[1].replace(/^([+-]?)$/, '$11')), +(/n\s*([+-]\s*\d+)/.exec(arg)?.[1].replace(/\s/g, '') || 0)] : [0, 0, +arg]) : fail()); }
        else { const v = name().toLowerCase(); T.push(e => e._t.toLowerCase() === v); }
      }
      if (!any && !(chain.length === 0 && comb)) fail(); chain.push({ T, comb }); let sp = false; while (/\s/.test(s[i])) { i++; sp = true; } if (i >= s.length || s[i] === ',') break; if (/[>+~]/.test(s[i])) { comb = s[i++]; while (/\s/.test(s[i])) i++; } else if (sp) comb = ' '; else fail();
    }
    list.push(chain); if (s[i] === ',') { i++; continue; } if (i >= s.length) break;
  }
  cache.set(s, list); return list;
}
function hit(e, t, k, root) {
  if (!t[k].T.every(f => f(e, root))) return false; if (!k) return true; const c = t[k].comb;
  if (c === '>') return e.parentNode?.nodeType === 1 && hit(e.parentNode, t, k - 1, root); if (c === '+') { const p = e.previousElementSibling; return !!p && hit(p, t, k - 1, root); } if (c === '~') { for (let p = e.previousElementSibling; p; p = p.previousElementSibling) if (hit(p, t, k - 1, root)) return true; return false; }
  for (let p = e.parentNode; p?.nodeType === 1; p = p.parentNode) if (hit(p, t, k - 1, root)) return true; return false;
}

// ---------- the clock: nothing happens until run() moves it
const realNow = performance.now.bind(performance), DAY0 = Date.now();
export const clock = { t: 0, id: 1, timers: new Map(), frames: new Map() };
const pending = new Set(), busy = p => { pending.add(p); p.finally(() => pending.delete(p)); };
const realTimeout = globalThis.setTimeout, tick = () => new Promise(r => setImmediate(r));
const guard = (fn, where) => { try { return fn(); } catch (e) { page.fail(e, where); } };
const later = (fn, ms, every, a) => { const id = clock.id++; clock.timers.set(id, { at: clock.t + Math.max(every ? 1 : 0, +ms || 0), fn, every: every ? Math.max(1, +ms || 0) : 0, a }); return id; };
const due = () => { for (let n = 0; n < 5000; n++) { let id = 0, best = null; for (const [k, v] of clock.timers) if (v.at <= clock.t && (!best || v.at < best.at)) { best = v; id = k; } if (!best) return; best.every ? best.at += best.every : clock.timers.delete(id); guard(() => typeof best.fn === 'function' && best.fn(...best.a), 'timer'); } page.fail(new Error('timers never settle'), 'timer'); };

export const page = {
  errors: [], logs: [], badColors: {}, profile: false, worst: 0, frames: 0, ms: 0, layout: () => null, gl: null,
  fail(e, where) { e = e instanceof Error ? e : new Error(String(e?.message || e)); const key = e.name + e.message + (e.stack || '').split('\n')[1]; const was = this.errors.find(x => x.key === key); if (was) { was.n++; return; } this.errors.push({ key, n: 1, where, at: Math.round(clock.t) / 1000, message: `${e.name}: ${e.message}`, stack: (e.stack || '').replace(/file:\/\/\S*?\/(?=(js|lib|test)\/)/g, '') }); const ev = new Event('error'); Object.assign(ev, { error: e, message: e.message, filename: '', lineno: 0, colno: 0 }); if (!this._in) { this._in = true; try { win.dispatchEvent(ev); } finally { this._in = false; } } },
  // Move the game on by this many seconds. each(frame) can press things between frames.
  async run(sec, { fps = 60, each } = {}) { const step = 1000 / fps, n = Math.max(1, Math.round(sec * fps)); for (let i = 0; i < n; i++) { clock.t += step; due(); const F = [...clock.frames.values()]; clock.frames.clear(); const a = realNow(); for (const f of F) guard(() => f(clock.t), 'frame'); const ms = realNow() - a; this.ms += ms; this.frames++; this.worst = Math.max(this.worst, ms); dry(); if (each) await each(i); await tick(); } },
  // Start the game. The clock keeps moving while the files load, since a file may wait for it.
  async open(file = 'js/main.js') { let done = false, bad; import(pathToFileURL(path.join(ROOT, file)).href).then(() => done = true, e => { done = true; bad = e; }); for (let i = 0; !done && i < 4000; i++) { await this.run(1 / 60); if (i > 100) await new Promise(r => realTimeout(r, 1)); } if (bad) this.fail(bad, 'import'); else if (!done) this.fail(new Error(file + ' never finished loading'), 'import'); await this.settle(); },
  // Wait for pictures and imports that take real time.
  async settle(ms = 3000) { const end = realNow() + ms; do { await tick(); } while (pending.size && realNow() < end); await new Promise(r => realTimeout(r, 5)); },
  tap(el, x, y) { if (typeof el === 'string') el = doc.querySelector(el); if (!el) return false; const r = el.getBoundingClientRect(), o = { bubbles: true, clientX: x ?? r.left + r.width / 2, clientY: y ?? r.top + r.height / 2, buttons: 1 }; el.dispatchEvent(new UIEvent('pointerdown', o)); el.dispatchEvent(new UIEvent('pointerup', { ...o, buttons: 0 })); if (el.isConnected) el.click(); return true; },
  key(code, down = true) { (doc.activeElement || doc.body).dispatchEvent(new UIEvent(down ? 'keydown' : 'keyup', { bubbles: true, code, key: code.replace(/^Key|^Digit/, '').toLowerCase() })); },
  hide(on = true) { doc.visibilityState = on ? 'hidden' : 'visible'; doc.hidden = on; doc.dispatchEvent(new Event('visibilitychange', { bubbles: true })); if (on) win.dispatchEvent(new Event('pagehide')); else win.dispatchEvent(new Event('pageshow')); },
  size(w, h) { win.innerWidth = globalThis.innerWidth = w; win.innerHeight = globalThis.innerHeight = h; Object.assign(win.visualViewport, { width: w, height: h }); win.dispatchEvent(new Event('resize')); },
  event: (t, o) => new UIEvent(t, { bubbles: true, ...o }),
};

const sound = () => { const node = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : k === 'connect' ? n => n : k === 'getChannelData' ? () => t.d ??= new Float32Array(t.len || 1) : k in t && k !== 'name' && k !== 'length' ? t[k] : k === 'length' ? t.len || 0 : node(), set: (t, k, v) => { if (k !== 'length' && k !== 'name') t[k] = v; return true; }, apply: () => node() });
  return class AudioContext extends EventTarget { state = 'running'; sampleRate = 44100; destination = node(); listener = node(); get currentTime() { return clock.t / 1000; } resume() { this.state = 'running'; return Promise.resolve(); } suspend() { this.state = 'suspended'; return Promise.resolve(); } close() { this.state = 'closed'; return Promise.resolve(); } decodeAudioData() { return Promise.resolve(node()); } createBuffer(c, n, r) { if (!(n > 0)) throw err('NotSupportedError', 'createBuffer: ' + n + ' frames'); const d = Array.from({ length: c }, () => new Float32Array(n)); return { length: n, sampleRate: r, numberOfChannels: c, duration: n / r, getChannelData: i => d[i], copyToChannel() {} }; } createGain() { return anode(this); } createOscillator() { return anode(this); } createBiquadFilter() { return anode(this); } createBufferSource() { return anode(this); } createDynamicsCompressor() { return anode(this); } createStereoPanner() { return anode(this); } createDelay() { return anode(this); } createWaveShaper() { return anode(this); } createConvolver() { return anode(this); } createAnalyser() { return anode(this); } createPanner() { return anode(this); } createChannelMerger() { return anode(this); } createConstantSource() { return anode(this); } createPeriodicWave() { return {}; } };
  function anode(ac) { const P = {}, param = () => { let v = 0; const chk = (x, w) => { if (!Number.isFinite(+x)) throw new TypeError('AudioParam.' + w + ': ' + x); }; return { get value() { return v; }, set value(x) { chk(x, 'value'); v = x; }, setValueAtTime(x, t) { chk(x, 'setValueAtTime'); chk(t, 'setValueAtTime'); return this; }, linearRampToValueAtTime(x, t) { chk(x, 'linearRamp'); chk(t, 'linearRamp'); return this; }, exponentialRampToValueAtTime(x, t) { chk(x, 'exponentialRamp'); chk(t, 'exponentialRamp'); if (!+x) throw new RangeError('exponentialRamp: to zero'); return this; }, setTargetAtTime(x, t, c) { chk(x, 'setTarget'); chk(t, 'setTarget'); chk(c, 'setTarget'); return this; }, setValueCurveAtTime() { return this; }, cancelScheduledValues() { return this; }, cancelAndHoldAtTime() { return this; } }; };
    const n = new EventTarget(); return Object.assign(n, { context: ac, connect: x => x, disconnect() {}, start(t = 0) { if (n._on) throw err('InvalidStateError', 'start: twice'); n._on = true; if (!(t >= 0)) throw new RangeError('start: ' + t); }, stop(t = 0) { if (!n._on) throw err('InvalidStateError', 'stop: before start'); win.setTimeout(() => n.dispatchEvent(new Event('ended')), Math.max(0, t * 1000 - clock.t)); }, setPeriodicWave() {}, getByteFrequencyData() {}, getByteTimeDomainData() {}, getFloatTimeDomainData() {}, frequencyBinCount: 128, fftSize: 256 }, Object.fromEntries('gain frequency detune Q pan delayTime playbackRate threshold knee ratio attack release offset'.split(' ').map(k => [k, param()]))); }
};

// A localStorage that can be told to be full, or to refuse, as Safari does.
class Store { constructor() { this._m = new Map(); this.full = false; } get length() { return this._m.size; } key(i) { return [...this._m.keys()][i] ?? null; } getItem(k) { return this._m.get(String(k)) ?? null; } setItem(k, v) { if (this.full || String(v).length > 5e6) throw err('QuotaExceededError', 'the storage is full'); this._m.set(String(k), String(v)); } removeItem(k) { this._m.delete(String(k)); } clear() { this._m.clear(); } }

export async function boot({ html = 'index.html', search = '', width = 844, height = 390, dpr = 3, save = {}, time = null, touch = true, layout } = {}) {
  win = new EventTarget(); const origin = pathToFileURL(ROOT + '/').href; if (layout) page.layout = layout; if (time) clock.day = +new Date(time) - DAY0;
  const RealDate = Date, skew = clock.day || 0; globalThis.Date = class extends RealDate { constructor(...a) { a.length ? super(...a) : super(DAY0 + skew + clock.t); } static now() { return Math.floor(DAY0 + skew + clock.t); } };
  doc = new (class Document extends Node { nodeType = 9; visibilityState = 'visible'; hidden = false; readyState = 'loading'; cookie = ''; fullscreenElement = null; activeElement = null; createElement(t) { return make(t); } createElementNS(ns, t) { return make(t, ns); } createTextNode(s) { return new Text(String(s)); } createComment(s) { return new Comment(s); } createDocumentFragment() { return new Fragment(); } getElementById(id) { const w = n => { for (const c of n.childNodes) if (c.nodeType === 1) { if (c._a.id === id) return c; const r = w(c); if (r) return r; } return null; }; return w(this); } get documentElement() { return this.children.find(e => e._t === 'html'); } get body() { return this.documentElement?.children.find(e => e._t === 'body') || null; } get head() { return this.documentElement?.children.find(e => e._t === 'head') || null; } get title() { return this.querySelector('title')?.textContent || ''; } set title(v) { const t = this.querySelector('title'); if (t) t.textContent = v; } elementFromPoint(x, y) { let best = this.body; const w = n => { for (const c of n.children) if (c._shown()) { const r = page.layout(c); if (r && x >= r.x && y >= r.y && x < r.x + r.width && y < r.y + r.height) best = c; w(c); } }; w(this.body); return best; } elementsFromPoint(x, y) { return [this.elementFromPoint(x, y)]; } createTreeWalker(root, what = 0xffffffff) { const L = []; const w = n => { for (const c of n.childNodes) { if ((what & 1 && c.nodeType === 1) || (what & 4 && c.nodeType === 3)) L.push(c); w(c); } }; w(root); let i = -1; return { currentNode: root, nextNode() { return L[++i] ? this.currentNode = L[i] : null; } }; } createEvent() { return new Event(''); } hasFocus() { return true; } exitFullscreen() { return Promise.resolve(); } fonts = { ready: Promise.resolve(), load: () => Promise.resolve([]), check: () => true, add() {}, addEventListener() {} }; get defaultView() { return win; } get styleSheets() { return []; } get scripts() { return this.querySelectorAll('script'); } get links() { return this.querySelectorAll('a[href]'); } get scrollingElement() { return this.documentElement; } })();
  parse(existsSync(path.join(ROOT, html)) ? readFileSync(path.join(ROOT, html), 'utf8') : html, doc); doc.activeElement = doc.body;
  const url = new URL('http://localhost/' + search), nav = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile/15E148 Safari/604.1', platform: 'iPhone', language: 'en-US', languages: ['en-US'], maxTouchPoints: touch ? 5 : 0, hardwareConcurrency: 4, onLine: true, standalone: false, vibrate: undefined, getGamepads: () => [], share: undefined, clipboard: { writeText: () => Promise.resolve(), readText: () => Promise.resolve('') }, storage: { persist: () => Promise.resolve(true), estimate: () => Promise.resolve({}) }, wakeLock: { request: () => Promise.resolve({ release() {}, addEventListener() {} }) } };
  const AC = sound(), media = q => { const o = new EventTarget(); o.media = q; o.matches = /coarse|hover: ?none/.test(q) ? touch : /landscape/.test(q) ? win.innerWidth > win.innerHeight : /portrait/.test(q) ? win.innerWidth <= win.innerHeight : /max-width: ?(\d+)/.test(q) ? win.innerWidth <= +RegExp.$1 : /min-width: ?(\d+)/.test(q) ? win.innerWidth >= +RegExp.$1 : /max-height: ?(\d+)/.test(q) ? win.innerHeight <= +RegExp.$1 : false; o.addListener = f => o.addEventListener('change', f); o.removeListener = f => o.removeEventListener('change', f); return o; };
  const store = new Store(); for (const k in save) store._m.set(k, typeof save[k] === 'string' ? save[k] : JSON.stringify(save[k]));
  class Watch { constructor(fn) { this.fn = fn; } observe(el) { win.setTimeout(() => guard(() => this.fn([{ target: el, isIntersecting: true, intersectionRatio: 1, contentRect: el.getBoundingClientRect(), boundingClientRect: el.getBoundingClientRect() }], this), 'observer'), 0); } unobserve() {} disconnect() {} }
  const G = { document: doc, location: { href: url.href, search: url.search, hash: '', pathname: '/', origin: url.origin, protocol: 'http:', host: 'localhost', hostname: 'localhost', reload() { page.reloads = (page.reloads || 0) + 1; }, assign(u) { page.went = u; }, replace(u) { page.went = u; } }, navigator: nav, localStorage: store, sessionStorage: new Store(), innerWidth: width, innerHeight: height, outerWidth: width, outerHeight: height, devicePixelRatio: dpr, scrollX: 0, scrollY: 0, screen: { width, height, orientation: Object.assign(new EventTarget(), { type: 'landscape-primary', angle: 90, lock: () => Promise.reject(err('NotSupportedError', 'no')) }) }, visualViewport: Object.assign(new EventTarget(), { width, height, scale: 1, offsetTop: 0, offsetLeft: 0 }), history: { pushState() {}, replaceState() {}, back() {}, state: null, length: 1 },
    setTimeout: (f, ms, ...a) => later(f, ms, 0, a), setInterval: (f, ms, ...a) => later(f, ms, 1, a), clearTimeout: id => { clock.timers.delete(id); }, clearInterval: id => { clock.timers.delete(id); }, requestAnimationFrame: f => { const id = clock.id++; clock.frames.set(id, f); return id; }, cancelAnimationFrame: id => { clock.frames.delete(id); }, requestIdleCallback: f => later(f, 1, 0, [{ timeRemaining: () => 10, didTimeout: false }]), cancelIdleCallback: id => { clock.timers.delete(id); },
    getComputedStyle: (el, p) => new Proxy({}, { get: (_, k) => k === 'getPropertyValue' ? n => el.style.getPropertyValue(n) || doc.documentElement.style.getPropertyValue(n) : k === 'display' ? el._shown() ? el.style.display || 'block' : 'none' : el.style[k] || (k === 'fontSize' ? '16px' : k === 'opacity' ? '1' : /^(padding|margin|border|inset|top|left)/.test(k) ? '0px' : '') }), matchMedia: media, scrollTo() {}, scrollBy() {}, focus() {}, blur() {}, open() { return null; }, alert() {}, confirm: () => true, prompt: () => null, print() {}, getSelection: () => ({ removeAllRanges() {} }),
    Event, UIEvent, CustomEvent, MouseEvent: UIEvent, PointerEvent: UIEvent, KeyboardEvent: UIEvent, TouchEvent: UIEvent, WheelEvent: UIEvent, FocusEvent: UIEvent, InputEvent: UIEvent, EventTarget, Node, Element, HTMLElement: Element, HTMLCanvasElement: Canvas, HTMLImageElement: Img, HTMLButtonElement: Element, HTMLInputElement: Element, SVGElement: Element, DocumentFragment: Fragment, Text, NodeFilter: { SHOW_TEXT: 4, SHOW_ELEMENT: 1, SHOW_ALL: 0xffffffff, FILTER_ACCEPT: 1 }, MutationObserver, ResizeObserver: Watch, IntersectionObserver: Watch, AudioContext: AC, webkitAudioContext: AC, Image: function (w, h) { const i = new Img(); if (w) i.width = w; if (h) i.height = h; return i; }, Audio: function () { return make('audio'); }, OffscreenCanvas: class { constructor(w, h) { const c = new Canvas(); c.width = w; c.height = h; return c; } }, ImageData, DOMMatrix, Path2D: napi?.Path2D || Path2DStub, DOMRect: class { constructor(x = 0, y = 0, width = 0, height = 0) { Object.assign(this, { x, y, width, height, left: x, top: y, right: x + width, bottom: y + height }); } }, DOMParser: class { parseFromString(s) { const f = new Fragment(); parse(s, f); f.body = f.querySelector('body') || f; f.documentElement = f.children[0]; return f; } }, CSS: { supports: () => true, escape: s => String(s).replace(/[^\w-]/g, c => '\\' + c) }, createImageBitmap: async s => { const c = new Canvas(); c.width = s.width; c.height = s.height; if (s.data) c.getContext('2d').putImageData(s, 0, 0); else if (s._c || s instanceof Element) c.getContext('2d').drawImage(s, 0, 0); c.close = () => {}; return c; },
    fetch: async (u, o) => { try { const b = readFileSync(local(String(u.url || u))); return new Response(o?.method === 'HEAD' ? null : b, { status: 200, headers: { 'last-modified': new RealDate(DAY0).toUTCString() } }); } catch { throw new TypeError('Failed to fetch'); } }, isSecureContext: true, name: '', closed: false };
  Object.assign(win, G); win.window = win.self = win.globalThis = win.top = win.parent = win;
  for (const k of Object.keys(G)) Object.defineProperty(globalThis, k, { value: G[k], writable: true, configurable: true, enumerable: true });
  // window.x and a bare x are the same thing in a browser: keep both sides in step.
  globalThis.window = globalThis.self = globalThis.top = globalThis.parent = globalThis; for (const k of ['addEventListener', 'removeEventListener', 'dispatchEvent']) globalThis[k] = win[k].bind(win);
  win = new Proxy(win, { get: (t, k) => k in globalThis && k !== '_l' && !(k in EventTarget.prototype) ? globalThis[k] : t[k], set: (t, k, v) => { k === '_l' ? t[k] = v : globalThis[k] = v; return true; } });
  for (const k of ['addEventListener', 'removeEventListener', 'dispatchEvent']) globalThis[k] = (...a) => EventTarget.prototype[k].apply(win, a);
  Object.defineProperty(performance, 'now', { value: () => clock.t, configurable: true, writable: true }); performance.mark ??= () => {}; performance.measure ??= () => {};
  const mk = URL.createObjectURL; URL.createObjectURL = b => { const id = mk ? 'blob:' + clock.id++ : ''; if (b?.arrayBuffer) busy(b.arrayBuffer().then(x => blobs.set(id, Buffer.from(x)))); return id; }; URL.revokeObjectURL = id => { blobs.delete(id); };
  process.on('unhandledRejection', e => page.fail(e, 'promise')); process.on('uncaughtException', e => page.fail(e, 'uncaught'));
  const ce = console.error, cw = console.warn; console.error = (...a) => { page.logs.push(a.map(x => x?.stack || String(x)).join(' ')); if (process.env.LOUD) ce(...a); }; console.warn = (...a) => { page.logs.push(a.map(String).join(' ')); if (process.env.LOUD) cw(...a); }; page.say = ce;
  const ready = () => { doc.readyState = 'complete'; doc.dispatchEvent(new Event('DOMContentLoaded', { bubbles: true })); win.dispatchEvent(new Event('load')); }; page.ready = ready; later(ready, 1, 0, []); page.origin = origin;
  return page;
}
