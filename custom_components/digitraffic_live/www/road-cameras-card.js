/*! road-cameras-card 1.8.0 | MIT License */
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __decorateClass = (decorators, target, key, kind) => {
  var result = kind > 1 ? void 0 : kind ? __getOwnPropDesc(target, key) : target;
  for (var i5 = decorators.length - 1, decorator; i5 >= 0; i5--)
    if (decorator = decorators[i5])
      result = (kind ? decorator(target, key, result) : decorator(result)) || result;
  if (kind && result) __defProp(target, key, result);
  return result;
};

// node_modules/@lit/reactive-element/css-tag.js
var t = globalThis;
var e = t.ShadowRoot && (void 0 === t.ShadyCSS || t.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype;
var s = /* @__PURE__ */ Symbol();
var o = /* @__PURE__ */ new WeakMap();
var n = class {
  constructor(t3, e5, o6) {
    if (this._$cssResult$ = true, o6 !== s) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
    this.cssText = t3, this.t = e5;
  }
  get styleSheet() {
    let t3 = this.o;
    const s4 = this.t;
    if (e && void 0 === t3) {
      const e5 = void 0 !== s4 && 1 === s4.length;
      e5 && (t3 = o.get(s4)), void 0 === t3 && ((this.o = t3 = new CSSStyleSheet()).replaceSync(this.cssText), e5 && o.set(s4, t3));
    }
    return t3;
  }
  toString() {
    return this.cssText;
  }
};
var r = (t3) => new n("string" == typeof t3 ? t3 : t3 + "", void 0, s);
var i = (t3, ...e5) => {
  const o6 = 1 === t3.length ? t3[0] : e5.reduce((e6, s4, o7) => e6 + ((t4) => {
    if (true === t4._$cssResult$) return t4.cssText;
    if ("number" == typeof t4) return t4;
    throw Error("Value passed to 'css' function must be a 'css' function result: " + t4 + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
  })(s4) + t3[o7 + 1], t3[0]);
  return new n(o6, t3, s);
};
var S = (s4, o6) => {
  if (e) s4.adoptedStyleSheets = o6.map((t3) => t3 instanceof CSSStyleSheet ? t3 : t3.styleSheet);
  else for (const e5 of o6) {
    const o7 = document.createElement("style"), n5 = t.litNonce;
    void 0 !== n5 && o7.setAttribute("nonce", n5), o7.textContent = e5.cssText, s4.appendChild(o7);
  }
};
var c = e ? (t3) => t3 : (t3) => t3 instanceof CSSStyleSheet ? ((t4) => {
  let e5 = "";
  for (const s4 of t4.cssRules) e5 += s4.cssText;
  return r(e5);
})(t3) : t3;

// node_modules/@lit/reactive-element/reactive-element.js
var { is: i2, defineProperty: e2, getOwnPropertyDescriptor: h, getOwnPropertyNames: r2, getOwnPropertySymbols: o2, getPrototypeOf: n2 } = Object;
var a = globalThis;
var c2 = a.trustedTypes;
var l = c2 ? c2.emptyScript : "";
var p = a.reactiveElementPolyfillSupport;
var d = (t3, s4) => t3;
var u = { toAttribute(t3, s4) {
  switch (s4) {
    case Boolean:
      t3 = t3 ? l : null;
      break;
    case Object:
    case Array:
      t3 = null == t3 ? t3 : JSON.stringify(t3);
  }
  return t3;
}, fromAttribute(t3, s4) {
  let i5 = t3;
  switch (s4) {
    case Boolean:
      i5 = null !== t3;
      break;
    case Number:
      i5 = null === t3 ? null : Number(t3);
      break;
    case Object:
    case Array:
      try {
        i5 = JSON.parse(t3);
      } catch (t4) {
        i5 = null;
      }
  }
  return i5;
} };
var f = (t3, s4) => !i2(t3, s4);
var b = { attribute: true, type: String, converter: u, reflect: false, useDefault: false, hasChanged: f };
Symbol.metadata ?? (Symbol.metadata = /* @__PURE__ */ Symbol("metadata")), a.litPropertyMetadata ?? (a.litPropertyMetadata = /* @__PURE__ */ new WeakMap());
var y = class extends HTMLElement {
  static addInitializer(t3) {
    this._$Ei(), (this.l ?? (this.l = [])).push(t3);
  }
  static get observedAttributes() {
    return this.finalize(), this._$Eh && [...this._$Eh.keys()];
  }
  static createProperty(t3, s4 = b) {
    if (s4.state && (s4.attribute = false), this._$Ei(), this.prototype.hasOwnProperty(t3) && ((s4 = Object.create(s4)).wrapped = true), this.elementProperties.set(t3, s4), !s4.noAccessor) {
      const i5 = /* @__PURE__ */ Symbol(), h3 = this.getPropertyDescriptor(t3, i5, s4);
      void 0 !== h3 && e2(this.prototype, t3, h3);
    }
  }
  static getPropertyDescriptor(t3, s4, i5) {
    const { get: e5, set: r6 } = h(this.prototype, t3) ?? { get() {
      return this[s4];
    }, set(t4) {
      this[s4] = t4;
    } };
    return { get: e5, set(s5) {
      const h3 = e5?.call(this);
      r6?.call(this, s5), this.requestUpdate(t3, h3, i5);
    }, configurable: true, enumerable: true };
  }
  static getPropertyOptions(t3) {
    return this.elementProperties.get(t3) ?? b;
  }
  static _$Ei() {
    if (this.hasOwnProperty(d("elementProperties"))) return;
    const t3 = n2(this);
    t3.finalize(), void 0 !== t3.l && (this.l = [...t3.l]), this.elementProperties = new Map(t3.elementProperties);
  }
  static finalize() {
    if (this.hasOwnProperty(d("finalized"))) return;
    if (this.finalized = true, this._$Ei(), this.hasOwnProperty(d("properties"))) {
      const t4 = this.properties, s4 = [...r2(t4), ...o2(t4)];
      for (const i5 of s4) this.createProperty(i5, t4[i5]);
    }
    const t3 = this[Symbol.metadata];
    if (null !== t3) {
      const s4 = litPropertyMetadata.get(t3);
      if (void 0 !== s4) for (const [t4, i5] of s4) this.elementProperties.set(t4, i5);
    }
    this._$Eh = /* @__PURE__ */ new Map();
    for (const [t4, s4] of this.elementProperties) {
      const i5 = this._$Eu(t4, s4);
      void 0 !== i5 && this._$Eh.set(i5, t4);
    }
    this.elementStyles = this.finalizeStyles(this.styles);
  }
  static finalizeStyles(s4) {
    const i5 = [];
    if (Array.isArray(s4)) {
      const e5 = new Set(s4.flat(1 / 0).reverse());
      for (const s5 of e5) i5.unshift(c(s5));
    } else void 0 !== s4 && i5.push(c(s4));
    return i5;
  }
  static _$Eu(t3, s4) {
    const i5 = s4.attribute;
    return false === i5 ? void 0 : "string" == typeof i5 ? i5 : "string" == typeof t3 ? t3.toLowerCase() : void 0;
  }
  constructor() {
    super(), this._$Ep = void 0, this.isUpdatePending = false, this.hasUpdated = false, this._$Em = null, this._$Ev();
  }
  _$Ev() {
    this._$ES = new Promise((t3) => this.enableUpdating = t3), this._$AL = /* @__PURE__ */ new Map(), this._$E_(), this.requestUpdate(), this.constructor.l?.forEach((t3) => t3(this));
  }
  addController(t3) {
    (this._$EO ?? (this._$EO = /* @__PURE__ */ new Set())).add(t3), void 0 !== this.renderRoot && this.isConnected && t3.hostConnected?.();
  }
  removeController(t3) {
    this._$EO?.delete(t3);
  }
  _$E_() {
    const t3 = /* @__PURE__ */ new Map(), s4 = this.constructor.elementProperties;
    for (const i5 of s4.keys()) this.hasOwnProperty(i5) && (t3.set(i5, this[i5]), delete this[i5]);
    t3.size > 0 && (this._$Ep = t3);
  }
  createRenderRoot() {
    const t3 = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
    return S(t3, this.constructor.elementStyles), t3;
  }
  connectedCallback() {
    this.renderRoot ?? (this.renderRoot = this.createRenderRoot()), this.enableUpdating(true), this._$EO?.forEach((t3) => t3.hostConnected?.());
  }
  enableUpdating(t3) {
  }
  disconnectedCallback() {
    this._$EO?.forEach((t3) => t3.hostDisconnected?.());
  }
  attributeChangedCallback(t3, s4, i5) {
    this._$AK(t3, i5);
  }
  _$ET(t3, s4) {
    const i5 = this.constructor.elementProperties.get(t3), e5 = this.constructor._$Eu(t3, i5);
    if (void 0 !== e5 && true === i5.reflect) {
      const h3 = (void 0 !== i5.converter?.toAttribute ? i5.converter : u).toAttribute(s4, i5.type);
      this._$Em = t3, null == h3 ? this.removeAttribute(e5) : this.setAttribute(e5, h3), this._$Em = null;
    }
  }
  _$AK(t3, s4) {
    const i5 = this.constructor, e5 = i5._$Eh.get(t3);
    if (void 0 !== e5 && this._$Em !== e5) {
      const t4 = i5.getPropertyOptions(e5), h3 = "function" == typeof t4.converter ? { fromAttribute: t4.converter } : void 0 !== t4.converter?.fromAttribute ? t4.converter : u;
      this._$Em = e5;
      const r6 = h3.fromAttribute(s4, t4.type);
      this[e5] = r6 ?? this._$Ej?.get(e5) ?? r6, this._$Em = null;
    }
  }
  requestUpdate(t3, s4, i5, e5 = false, h3) {
    if (void 0 !== t3) {
      const r6 = this.constructor;
      if (false === e5 && (h3 = this[t3]), i5 ?? (i5 = r6.getPropertyOptions(t3)), !((i5.hasChanged ?? f)(h3, s4) || i5.useDefault && i5.reflect && h3 === this._$Ej?.get(t3) && !this.hasAttribute(r6._$Eu(t3, i5)))) return;
      this.C(t3, s4, i5);
    }
    false === this.isUpdatePending && (this._$ES = this._$EP());
  }
  C(t3, s4, { useDefault: i5, reflect: e5, wrapped: h3 }, r6) {
    i5 && !(this._$Ej ?? (this._$Ej = /* @__PURE__ */ new Map())).has(t3) && (this._$Ej.set(t3, r6 ?? s4 ?? this[t3]), true !== h3 || void 0 !== r6) || (this._$AL.has(t3) || (this.hasUpdated || i5 || (s4 = void 0), this._$AL.set(t3, s4)), true === e5 && this._$Em !== t3 && (this._$Eq ?? (this._$Eq = /* @__PURE__ */ new Set())).add(t3));
  }
  async _$EP() {
    this.isUpdatePending = true;
    try {
      await this._$ES;
    } catch (t4) {
      Promise.reject(t4);
    }
    const t3 = this.scheduleUpdate();
    return null != t3 && await t3, !this.isUpdatePending;
  }
  scheduleUpdate() {
    return this.performUpdate();
  }
  performUpdate() {
    if (!this.isUpdatePending) return;
    if (!this.hasUpdated) {
      if (this.renderRoot ?? (this.renderRoot = this.createRenderRoot()), this._$Ep) {
        for (const [t5, s5] of this._$Ep) this[t5] = s5;
        this._$Ep = void 0;
      }
      const t4 = this.constructor.elementProperties;
      if (t4.size > 0) for (const [s5, i5] of t4) {
        const { wrapped: t5 } = i5, e5 = this[s5];
        true !== t5 || this._$AL.has(s5) || void 0 === e5 || this.C(s5, void 0, i5, e5);
      }
    }
    let t3 = false;
    const s4 = this._$AL;
    try {
      t3 = this.shouldUpdate(s4), t3 ? (this.willUpdate(s4), this._$EO?.forEach((t4) => t4.hostUpdate?.()), this.update(s4)) : this._$EM();
    } catch (s5) {
      throw t3 = false, this._$EM(), s5;
    }
    t3 && this._$AE(s4);
  }
  willUpdate(t3) {
  }
  _$AE(t3) {
    this._$EO?.forEach((t4) => t4.hostUpdated?.()), this.hasUpdated || (this.hasUpdated = true, this.firstUpdated(t3)), this.updated(t3);
  }
  _$EM() {
    this._$AL = /* @__PURE__ */ new Map(), this.isUpdatePending = false;
  }
  get updateComplete() {
    return this.getUpdateComplete();
  }
  getUpdateComplete() {
    return this._$ES;
  }
  shouldUpdate(t3) {
    return true;
  }
  update(t3) {
    this._$Eq && (this._$Eq = this._$Eq.forEach((t4) => this._$ET(t4, this[t4]))), this._$EM();
  }
  updated(t3) {
  }
  firstUpdated(t3) {
  }
};
y.elementStyles = [], y.shadowRootOptions = { mode: "open" }, y[d("elementProperties")] = /* @__PURE__ */ new Map(), y[d("finalized")] = /* @__PURE__ */ new Map(), p?.({ ReactiveElement: y }), (a.reactiveElementVersions ?? (a.reactiveElementVersions = [])).push("2.1.2");

// node_modules/lit-html/lit-html.js
var t2 = globalThis;
var i3 = (t3) => t3;
var s2 = t2.trustedTypes;
var e3 = s2 ? s2.createPolicy("lit-html", { createHTML: (t3) => t3 }) : void 0;
var h2 = "$lit$";
var o3 = `lit$${Math.random().toFixed(9).slice(2)}$`;
var n3 = "?" + o3;
var r3 = `<${n3}>`;
var l2 = document;
var c3 = () => l2.createComment("");
var a2 = (t3) => null === t3 || "object" != typeof t3 && "function" != typeof t3;
var u2 = Array.isArray;
var d2 = (t3) => u2(t3) || "function" == typeof t3?.[Symbol.iterator];
var f2 = "[ 	\n\f\r]";
var v = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g;
var _ = /-->/g;
var m = />/g;
var p2 = RegExp(`>|${f2}(?:([^\\s"'>=/]+)(${f2}*=${f2}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`, "g");
var g = /'/g;
var $ = /"/g;
var y2 = /^(?:script|style|textarea|title)$/i;
var x = (t3) => (i5, ...s4) => ({ _$litType$: t3, strings: i5, values: s4 });
var b2 = x(1);
var w = x(2);
var T = x(3);
var E = /* @__PURE__ */ Symbol.for("lit-noChange");
var A = /* @__PURE__ */ Symbol.for("lit-nothing");
var C = /* @__PURE__ */ new WeakMap();
var P = l2.createTreeWalker(l2, 129);
function V(t3, i5) {
  if (!u2(t3) || !t3.hasOwnProperty("raw")) throw Error("invalid template strings array");
  return void 0 !== e3 ? e3.createHTML(i5) : i5;
}
var N = (t3, i5) => {
  const s4 = t3.length - 1, e5 = [];
  let n5, l3 = 2 === i5 ? "<svg>" : 3 === i5 ? "<math>" : "", c4 = v;
  for (let i6 = 0; i6 < s4; i6++) {
    const s5 = t3[i6];
    let a3, u3, d3 = -1, f3 = 0;
    for (; f3 < s5.length && (c4.lastIndex = f3, u3 = c4.exec(s5), null !== u3); ) f3 = c4.lastIndex, c4 === v ? "!--" === u3[1] ? c4 = _ : void 0 !== u3[1] ? c4 = m : void 0 !== u3[2] ? (y2.test(u3[2]) && (n5 = RegExp("</" + u3[2], "g")), c4 = p2) : void 0 !== u3[3] && (c4 = p2) : c4 === p2 ? ">" === u3[0] ? (c4 = n5 ?? v, d3 = -1) : void 0 === u3[1] ? d3 = -2 : (d3 = c4.lastIndex - u3[2].length, a3 = u3[1], c4 = void 0 === u3[3] ? p2 : '"' === u3[3] ? $ : g) : c4 === $ || c4 === g ? c4 = p2 : c4 === _ || c4 === m ? c4 = v : (c4 = p2, n5 = void 0);
    const x2 = c4 === p2 && t3[i6 + 1].startsWith("/>") ? " " : "";
    l3 += c4 === v ? s5 + r3 : d3 >= 0 ? (e5.push(a3), s5.slice(0, d3) + h2 + s5.slice(d3) + o3 + x2) : s5 + o3 + (-2 === d3 ? i6 : x2);
  }
  return [V(t3, l3 + (t3[s4] || "<?>") + (2 === i5 ? "</svg>" : 3 === i5 ? "</math>" : "")), e5];
};
var S2 = class _S {
  constructor({ strings: t3, _$litType$: i5 }, e5) {
    let r6;
    this.parts = [];
    let l3 = 0, a3 = 0;
    const u3 = t3.length - 1, d3 = this.parts, [f3, v2] = N(t3, i5);
    if (this.el = _S.createElement(f3, e5), P.currentNode = this.el.content, 2 === i5 || 3 === i5) {
      const t4 = this.el.content.firstChild;
      t4.replaceWith(...t4.childNodes);
    }
    for (; null !== (r6 = P.nextNode()) && d3.length < u3; ) {
      if (1 === r6.nodeType) {
        if (r6.hasAttributes()) for (const t4 of r6.getAttributeNames()) if (t4.endsWith(h2)) {
          const i6 = v2[a3++], s4 = r6.getAttribute(t4).split(o3), e6 = /([.?@])?(.*)/.exec(i6);
          d3.push({ type: 1, index: l3, name: e6[2], strings: s4, ctor: "." === e6[1] ? I : "?" === e6[1] ? L : "@" === e6[1] ? z : H }), r6.removeAttribute(t4);
        } else t4.startsWith(o3) && (d3.push({ type: 6, index: l3 }), r6.removeAttribute(t4));
        if (y2.test(r6.tagName)) {
          const t4 = r6.textContent.split(o3), i6 = t4.length - 1;
          if (i6 > 0) {
            r6.textContent = s2 ? s2.emptyScript : "";
            for (let s4 = 0; s4 < i6; s4++) r6.append(t4[s4], c3()), P.nextNode(), d3.push({ type: 2, index: ++l3 });
            r6.append(t4[i6], c3());
          }
        }
      } else if (8 === r6.nodeType) if (r6.data === n3) d3.push({ type: 2, index: l3 });
      else {
        let t4 = -1;
        for (; -1 !== (t4 = r6.data.indexOf(o3, t4 + 1)); ) d3.push({ type: 7, index: l3 }), t4 += o3.length - 1;
      }
      l3++;
    }
  }
  static createElement(t3, i5) {
    const s4 = l2.createElement("template");
    return s4.innerHTML = t3, s4;
  }
};
function M(t3, i5, s4 = t3, e5) {
  if (i5 === E) return i5;
  let h3 = void 0 !== e5 ? s4._$Co?.[e5] : s4._$Cl;
  const o6 = a2(i5) ? void 0 : i5._$litDirective$;
  return h3?.constructor !== o6 && (h3?._$AO?.(false), void 0 === o6 ? h3 = void 0 : (h3 = new o6(t3), h3._$AT(t3, s4, e5)), void 0 !== e5 ? (s4._$Co ?? (s4._$Co = []))[e5] = h3 : s4._$Cl = h3), void 0 !== h3 && (i5 = M(t3, h3._$AS(t3, i5.values), h3, e5)), i5;
}
var R = class {
  constructor(t3, i5) {
    this._$AV = [], this._$AN = void 0, this._$AD = t3, this._$AM = i5;
  }
  get parentNode() {
    return this._$AM.parentNode;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  u(t3) {
    const { el: { content: i5 }, parts: s4 } = this._$AD, e5 = (t3?.creationScope ?? l2).importNode(i5, true);
    P.currentNode = e5;
    let h3 = P.nextNode(), o6 = 0, n5 = 0, r6 = s4[0];
    for (; void 0 !== r6; ) {
      if (o6 === r6.index) {
        let i6;
        2 === r6.type ? i6 = new k(h3, h3.nextSibling, this, t3) : 1 === r6.type ? i6 = new r6.ctor(h3, r6.name, r6.strings, this, t3) : 6 === r6.type && (i6 = new Z(h3, this, t3)), this._$AV.push(i6), r6 = s4[++n5];
      }
      o6 !== r6?.index && (h3 = P.nextNode(), o6++);
    }
    return P.currentNode = l2, e5;
  }
  p(t3) {
    let i5 = 0;
    for (const s4 of this._$AV) void 0 !== s4 && (void 0 !== s4.strings ? (s4._$AI(t3, s4, i5), i5 += s4.strings.length - 2) : s4._$AI(t3[i5])), i5++;
  }
};
var k = class _k {
  get _$AU() {
    return this._$AM?._$AU ?? this._$Cv;
  }
  constructor(t3, i5, s4, e5) {
    this.type = 2, this._$AH = A, this._$AN = void 0, this._$AA = t3, this._$AB = i5, this._$AM = s4, this.options = e5, this._$Cv = e5?.isConnected ?? true;
  }
  get parentNode() {
    let t3 = this._$AA.parentNode;
    const i5 = this._$AM;
    return void 0 !== i5 && 11 === t3?.nodeType && (t3 = i5.parentNode), t3;
  }
  get startNode() {
    return this._$AA;
  }
  get endNode() {
    return this._$AB;
  }
  _$AI(t3, i5 = this) {
    t3 = M(this, t3, i5), a2(t3) ? t3 === A || null == t3 || "" === t3 ? (this._$AH !== A && this._$AR(), this._$AH = A) : t3 !== this._$AH && t3 !== E && this._(t3) : void 0 !== t3._$litType$ ? this.$(t3) : void 0 !== t3.nodeType ? this.T(t3) : d2(t3) ? this.k(t3) : this._(t3);
  }
  O(t3) {
    return this._$AA.parentNode.insertBefore(t3, this._$AB);
  }
  T(t3) {
    this._$AH !== t3 && (this._$AR(), this._$AH = this.O(t3));
  }
  _(t3) {
    this._$AH !== A && a2(this._$AH) ? this._$AA.nextSibling.data = t3 : this.T(l2.createTextNode(t3)), this._$AH = t3;
  }
  $(t3) {
    const { values: i5, _$litType$: s4 } = t3, e5 = "number" == typeof s4 ? this._$AC(t3) : (void 0 === s4.el && (s4.el = S2.createElement(V(s4.h, s4.h[0]), this.options)), s4);
    if (this._$AH?._$AD === e5) this._$AH.p(i5);
    else {
      const t4 = new R(e5, this), s5 = t4.u(this.options);
      t4.p(i5), this.T(s5), this._$AH = t4;
    }
  }
  _$AC(t3) {
    let i5 = C.get(t3.strings);
    return void 0 === i5 && C.set(t3.strings, i5 = new S2(t3)), i5;
  }
  k(t3) {
    u2(this._$AH) || (this._$AH = [], this._$AR());
    const i5 = this._$AH;
    let s4, e5 = 0;
    for (const h3 of t3) e5 === i5.length ? i5.push(s4 = new _k(this.O(c3()), this.O(c3()), this, this.options)) : s4 = i5[e5], s4._$AI(h3), e5++;
    e5 < i5.length && (this._$AR(s4 && s4._$AB.nextSibling, e5), i5.length = e5);
  }
  _$AR(t3 = this._$AA.nextSibling, s4) {
    for (this._$AP?.(false, true, s4); t3 !== this._$AB; ) {
      const s5 = i3(t3).nextSibling;
      i3(t3).remove(), t3 = s5;
    }
  }
  setConnected(t3) {
    void 0 === this._$AM && (this._$Cv = t3, this._$AP?.(t3));
  }
};
var H = class {
  get tagName() {
    return this.element.tagName;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  constructor(t3, i5, s4, e5, h3) {
    this.type = 1, this._$AH = A, this._$AN = void 0, this.element = t3, this.name = i5, this._$AM = e5, this.options = h3, s4.length > 2 || "" !== s4[0] || "" !== s4[1] ? (this._$AH = Array(s4.length - 1).fill(new String()), this.strings = s4) : this._$AH = A;
  }
  _$AI(t3, i5 = this, s4, e5) {
    const h3 = this.strings;
    let o6 = false;
    if (void 0 === h3) t3 = M(this, t3, i5, 0), o6 = !a2(t3) || t3 !== this._$AH && t3 !== E, o6 && (this._$AH = t3);
    else {
      const e6 = t3;
      let n5, r6;
      for (t3 = h3[0], n5 = 0; n5 < h3.length - 1; n5++) r6 = M(this, e6[s4 + n5], i5, n5), r6 === E && (r6 = this._$AH[n5]), o6 || (o6 = !a2(r6) || r6 !== this._$AH[n5]), r6 === A ? t3 = A : t3 !== A && (t3 += (r6 ?? "") + h3[n5 + 1]), this._$AH[n5] = r6;
    }
    o6 && !e5 && this.j(t3);
  }
  j(t3) {
    t3 === A ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, t3 ?? "");
  }
};
var I = class extends H {
  constructor() {
    super(...arguments), this.type = 3;
  }
  j(t3) {
    this.element[this.name] = t3 === A ? void 0 : t3;
  }
};
var L = class extends H {
  constructor() {
    super(...arguments), this.type = 4;
  }
  j(t3) {
    this.element.toggleAttribute(this.name, !!t3 && t3 !== A);
  }
};
var z = class extends H {
  constructor(t3, i5, s4, e5, h3) {
    super(t3, i5, s4, e5, h3), this.type = 5;
  }
  _$AI(t3, i5 = this) {
    if ((t3 = M(this, t3, i5, 0) ?? A) === E) return;
    const s4 = this._$AH, e5 = t3 === A && s4 !== A || t3.capture !== s4.capture || t3.once !== s4.once || t3.passive !== s4.passive, h3 = t3 !== A && (s4 === A || e5);
    e5 && this.element.removeEventListener(this.name, this, s4), h3 && this.element.addEventListener(this.name, this, t3), this._$AH = t3;
  }
  handleEvent(t3) {
    "function" == typeof this._$AH ? this._$AH.call(this.options?.host ?? this.element, t3) : this._$AH.handleEvent(t3);
  }
};
var Z = class {
  constructor(t3, i5, s4) {
    this.element = t3, this.type = 6, this._$AN = void 0, this._$AM = i5, this.options = s4;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  _$AI(t3) {
    M(this, t3);
  }
};
var B = t2.litHtmlPolyfillSupport;
B?.(S2, k), (t2.litHtmlVersions ?? (t2.litHtmlVersions = [])).push("3.3.3");
var D = (t3, i5, s4) => {
  const e5 = s4?.renderBefore ?? i5;
  let h3 = e5._$litPart$;
  if (void 0 === h3) {
    const t4 = s4?.renderBefore ?? null;
    e5._$litPart$ = h3 = new k(i5.insertBefore(c3(), t4), t4, void 0, s4 ?? {});
  }
  return h3._$AI(t3), h3;
};

// node_modules/lit-element/lit-element.js
var s3 = globalThis;
var i4 = class extends y {
  constructor() {
    super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
  }
  createRenderRoot() {
    var _a;
    const t3 = super.createRenderRoot();
    return (_a = this.renderOptions).renderBefore ?? (_a.renderBefore = t3.firstChild), t3;
  }
  update(t3) {
    const r6 = this.render();
    this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(t3), this._$Do = D(r6, this.renderRoot, this.renderOptions);
  }
  connectedCallback() {
    super.connectedCallback(), this._$Do?.setConnected(true);
  }
  disconnectedCallback() {
    super.disconnectedCallback(), this._$Do?.setConnected(false);
  }
  render() {
    return E;
  }
};
i4._$litElement$ = true, i4["finalized"] = true, s3.litElementHydrateSupport?.({ LitElement: i4 });
var o4 = s3.litElementPolyfillSupport;
o4?.({ LitElement: i4 });
(s3.litElementVersions ?? (s3.litElementVersions = [])).push("4.2.2");

// node_modules/@lit/reactive-element/decorators/property.js
var o5 = { attribute: true, type: String, converter: u, reflect: false, hasChanged: f };
var r4 = (t3 = o5, e5, r6) => {
  const { kind: n5, metadata: i5 } = r6;
  let s4 = globalThis.litPropertyMetadata.get(i5);
  if (void 0 === s4 && globalThis.litPropertyMetadata.set(i5, s4 = /* @__PURE__ */ new Map()), "setter" === n5 && ((t3 = Object.create(t3)).wrapped = true), s4.set(r6.name, t3), "accessor" === n5) {
    const { name: o6 } = r6;
    return { set(r7) {
      const n6 = e5.get.call(this);
      e5.set.call(this, r7), this.requestUpdate(o6, n6, t3, true, r7);
    }, init(e6) {
      return void 0 !== e6 && this.C(o6, void 0, t3, e6), e6;
    } };
  }
  if ("setter" === n5) {
    const { name: o6 } = r6;
    return function(r7) {
      const n6 = this[o6];
      e5.call(this, r7), this.requestUpdate(o6, n6, t3, true, r7);
    };
  }
  throw Error("Unsupported decorator location: " + n5);
};
function n4(t3) {
  return (e5, o6) => "object" == typeof o6 ? r4(t3, e5, o6) : ((t4, e6, o7) => {
    const r6 = e6.hasOwnProperty(o7);
    return e6.constructor.createProperty(o7, t4), r6 ? Object.getOwnPropertyDescriptor(e6, o7) : void 0;
  })(t3, e5, o6);
}

// node_modules/@lit/reactive-element/decorators/state.js
function r5(r6) {
  return n4({ ...r6, state: true, attribute: false });
}

// src/const.ts
var CARD_VERSION = "1.8.0";
var PLATFORM = "digitraffic_live";
var WIND_UNITS = {
  "m/s": 1,
  "km/h": 1 / 3.6,
  mph: 0.44704,
  kn: 0.514444,
  "ft/s": 0.3048
};

// src/cameras.ts
var CAMERAS_ICON = "mdi:cctv";
var DAY = 24 * 3600;
var STEP = 600;
var GAP = 30 * 60;
var LEAST_PICTURE = 96;
var LEAST_WIDE_PICTURE = 150;
var GRID_GAP = 8;
var HEADER = 40;
var AROUND = 70;
var FULL_TIMELINE_FROM = 366;
function viewsOf(entities) {
  const views = (Array.isArray(entities) ? entities : []).map((view) => typeof view === "string" ? { entity: view } : view).filter((view) => !!view?.entity);
  return views.filter((view, index) => views.findIndex((other) => other.entity === view.entity) === index);
}
function iconOf({ icon }) {
  return (icon ?? CAMERAS_ICON).trim();
}
function headerHeight(config) {
  return (config.title ?? "title").trim() || iconOf(config) ? HEADER : 0;
}
function rowsOf(config) {
  const count = viewsOf(config.entities).length;
  const lines = count === 2 ? 2 : Math.ceil(count / 2);
  const pictures = lines * ((count === 2 ? LEAST_WIDE_PICTURE : LEAST_PICTURE) + GRID_GAP) - GRID_GAP;
  const header = headerHeight(config);
  return Math.max(header ? 6 : 5, Math.ceil((AROUND + header + pictures + 8) / 64));
}
function heightOf(config) {
  return rowsOf(config) * 64 - 8;
}
function hasFullTimeline(config) {
  return heightOf(config) - headerHeight(config) >= FULL_TIMELINE_FROM;
}
function cameraViews(hass) {
  return Object.values(hass.entities ?? {}).filter((entry) => entry?.platform === PLATFORM && entry.entity_id.startsWith("image.")).map((entry) => entry.entity_id);
}
function cameraOf(hass, entity) {
  return hass.entities?.[entity]?.device_id ?? void 0;
}
function viewsBeside(hass, entity) {
  const camera = cameraOf(hass, entity);
  return camera ? cameraViews(hass).filter((view) => cameraOf(hass, view) === camera) : [entity];
}
function nameOf(hass, entity, part) {
  const state = hass.states[entity];
  if (state && hass.formatEntityName) {
    return hass.formatEntityName(state, [{ type: part }]) ?? "";
  }
  const device = hass.devices?.[cameraOf(hass, entity) ?? ""];
  const camera = device?.name_by_user || device?.name || "";
  if (part === "device") {
    return camera;
  }
  const whole = String(state?.attributes.friendly_name ?? "");
  return whole.startsWith(camera) ? whole.slice(camera.length).trim() : whole;
}
function wholeName(hass, entity) {
  return [nameOf(hass, entity, "device"), nameOf(hass, entity, "entity")].filter(Boolean).join(", ");
}
function shortName(hass, entity, shown) {
  const camera = cameraOf(hass, entity);
  const others = shown.filter((other) => other !== entity);
  const beside = others.filter((other) => cameraOf(hass, other) === camera).length;
  const view = nameOf(hass, entity, "entity");
  if (beside && beside === others.length) {
    return view || wholeName(hass, entity);
  }
  const parts = nameOf(hass, entity, "device").split(", ");
  const names = others.map((other) => nameOf(hass, other, "device")).filter((name) => name && name !== parts.join(", "));
  let same = 0;
  while (names.length && same < parts.length - 1 && names.every((name) => name.split(", ")[same] === parts[same])) {
    same++;
  }
  return [...parts.slice(same), beside ? view : ""].filter(Boolean).join(", ") || view;
}
function newestTime(hass, entity) {
  const time = Date.parse(hass.states[entity]?.state ?? "");
  return Number.isNaN(time) ? void 0 : Math.floor(time / 1e3);
}
function pictureAt(pictures, time) {
  let best;
  for (const picture of pictures) {
    if (Math.abs(picture[0] - time) <= Math.abs((best?.[0] ?? Infinity) - time)) {
      best = picture;
    }
  }
  return best && Math.abs(best[0] - time) <= GAP ? best : void 0;
}
function stepAt(time, end) {
  const steps = Math.min(DAY / STEP, Math.round((end - time) / STEP));
  return steps <= 0 ? null : end - steps * STEP;
}

// src/daylight.ts
var RAD = Math.PI / 180;
var HORIZON = -0.833;
var SAMPLE = 600;
function sunAltitude(time, latitude, longitude) {
  const days = time / 86400 - 10957.5;
  const anomaly = (357.529 + 0.98560028 * days) * RAD;
  const sunLongitude = (280.459 + 0.98564736 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD;
  const tilt = (23.439 - 36e-8 * days) * RAD;
  const ascension = Math.atan2(Math.cos(tilt) * Math.sin(sunLongitude), Math.cos(sunLongitude));
  const declination = Math.asin(Math.sin(tilt) * Math.sin(sunLongitude));
  const hourAngle = (280.46061837 + 360.98564736629 * days + longitude) * RAD - ascension;
  const north = latitude * RAD;
  return Math.asin(Math.sin(north) * Math.sin(declination) + Math.cos(north) * Math.cos(declination) * Math.cos(hourAngle)) / RAD;
}
function daylight(start, end, latitude, longitude) {
  const up = (time) => sunAltitude(time, latitude, longitude) > HORIZON;
  const stretches = [];
  let since = up(start) ? start : void 0;
  for (let from = start; from < end; from += SAMPLE) {
    const to = Math.min(from + SAMPLE, end);
    if (up(to) === (since !== void 0)) {
      continue;
    }
    let [before, after] = [from, to];
    while (after - before > 1) {
      const middle = (before + after) / 2;
      if (up(middle) === up(from)) before = middle;
      else after = middle;
    }
    if (since === void 0) {
      since = after;
    } else {
      stretches.push([since, after]);
      since = void 0;
    }
  }
  if (since !== void 0) {
    stretches.push([since, end]);
  }
  return stretches;
}
function lightOf(stretches, start, end) {
  const day = stretches.find(([from, to]) => from > start && to < end);
  if (day) {
    return { kind: "day", from: day[0], to: day[1] };
  }
  return stretches.length === 2 ? { kind: "night", from: stretches[0][1], to: stretches[1][0] } : void 0;
}

// src/localize/languages/en.json
var en_default = {
  common: {
    name: "Road conditions",
    description: "Grip, temperatures, road surface, wind, rain and visibility from road weather stations",
    title: "Road conditions",
    invalid_configuration: "Invalid configuration. stations must be a list of road weather stations.",
    removed_options: "These options are no longer in use, {options}. Remove them. The README's section on upgrading tells more.",
    invalid_option: "Invalid option. layout must be list, station or line, title and icon text, icon_color and hide_scrollbar true or false, and hide a list of grip, road_warning, road_temperature, air_temperature, road_surface, wind, precipitation and visibility.",
    invalid_rows: "Invalid rows. It must be a whole number of at least {min}.",
    invalid_height: "Invalid height. It must be a number of pixels, at least {min}.",
    invalid_list_rows: "Invalid list_rows. It must be a whole number of at least 1.",
    station_without_device: "Invalid configuration. Every station needs its device.",
    one_station: "The One station layout shows one station. Remove the extra stations, or choose the List layout.",
    choose_stations: "Add the road weather stations in the card's settings",
    no_station: "Station not found",
    no_stations: "{count} stations not found",
    no_sensors: "Sensors not found",
    no_readings: "Readings are not available right now"
  },
  labels: {
    grip: "Grip",
    road_temperature: "Road temperature",
    air_temperature: "Air temperature",
    road_surface: "Road surface",
    wind: "Wind",
    gusts: "Gusts",
    precipitation: "Precipitation",
    visibility: "Visibility",
    road_warning: "Road weather warning"
  },
  tiles: {
    road: "Road",
    air: "Air"
  },
  line: {
    warnings_one: "A road weather warning at 1 station",
    warnings_other: "A road weather warning at {count} stations"
  },
  precipitation: {
    none: "No rain",
    very_light: "Light",
    drizzle: "Drizzle",
    rain: "Rain",
    snow: "Snow",
    wet_sleet: "Wet sleet",
    sleet: "Sleet",
    hail: "Hail",
    ice_crystals: "Ice crystals",
    snow_grains: "Snow grains",
    graupel: "Graupel",
    freezing_drizzle: "Freezing drizzle",
    freezing_rain: "Freezing rain",
    snow_or_sleet: "Snow/sleet",
    heavy_rain: "Heavy rain",
    heavy_snow: "Heavy snow",
    heavy_sleet: "Heavy sleet",
    heavy_snow_or_sleet: "Heavy snow/sleet"
  },
  editor: {
    layout: "Layout",
    layout_list: "List",
    layout_station: "One station",
    layout_line: "Line",
    title: "Title",
    title_helper: "Left empty, the title shown is {title}. If a space is set as its content, the title is hidden. With no title and no icon the whole header is hidden.",
    icon: "Icon",
    icon_color: "Colour the icon by state",
    stations: "Stations",
    stations_helper: "Road weather stations of Digitraffic Live. The One station layout shows a single station. The Line layout takes several stations and shows the one with the least grip.",
    device: "Road weather station",
    name: "Name",
    name_helper: "Replaces the station's own name",
    list_rows: "Greatest height of the list, in rows",
    list_rows_helper: "Rows mean the rows of a sections view. A list longer than this scrolls.",
    shown: "Details shown"
  },
  cameras: {
    name: "Road cameras",
    description: "The newest pictures from road cameras, and the last 24 hours on one timeline",
    invalid_configuration: "Invalid configuration. entities must be a list of road cameras' image entities.",
    title: "Road cameras",
    choose_cameras: "Add the road cameras in the card's settings",
    not_found: "Camera not found",
    not_camera: "Not a road camera's picture",
    no_new: "No new pictures",
    no_picture: "No picture",
    no_history: "Earlier pictures could not be loaded",
    views: "The camera's views",
    all: "Show all cameras",
    play: "Play",
    pause: "Pause",
    time: "Time of the pictures",
    now: "Now",
    newest: "Newest picture",
    minutes_ago: "{minutes} min ago",
    hours_ago: "{hours} h ago",
    hours_minutes_ago: "{hours} h {minutes} min ago",
    editor: {
      title: "Title",
      title_helper: "Left empty, the title shown is {title}. If a space is set as its content, the title is hidden. With no title and no icon the whole header is hidden.",
      icon: "Icon",
      icon_helper: "Left empty, no icon is shown",
      entities: "Cameras",
      entities_helper: "Pictures of Digitraffic Live's road cameras. A single camera is shown as wide as the card. Otherwise the pictures are in a grid, and a tap on one enlarges it.",
      entity: "Road camera picture",
      name: "Name",
      name_helper: "Replaces the camera's own name"
    }
  }
};

// src/localize/languages/fi.json
var fi_default = {
  common: {
    name: "Keli",
    description: "Ties\xE4\xE4asemien pito, l\xE4mp\xF6tilat, tienpinta, tuuli, sade ja n\xE4kyvyys",
    title: "Ajokeli",
    invalid_configuration: "Virheellinen konfiguraatio. stationsin on oltava lista ties\xE4\xE4asemia.",
    removed_options: "N\xE4m\xE4 asetukset eiv\xE4t ole en\xE4\xE4 k\xE4yt\xF6ss\xE4, {options}. Poista ne. Lis\xE4tietoja README:n p\xE4ivitysosiosta.",
    invalid_option: "Virheellinen asetus. layoutin on oltava list, station tai line, titlen ja iconin teksti\xE4, icon_colorin ja hide_scrollbarin true tai false, ja hiden lista, jossa voi olla grip, road_warning, road_temperature, air_temperature, road_surface, wind, precipitation ja visibility.",
    invalid_rows: "Virheellinen rows. Sen on oltava kokonaisluku, v\xE4hint\xE4\xE4n {min}.",
    invalid_height: "Virheellinen height. Sen on oltava luku pikselein\xE4, v\xE4hint\xE4\xE4n {min}.",
    invalid_list_rows: "Virheellinen list_rows. Sen on oltava kokonaisluku, v\xE4hint\xE4\xE4n 1.",
    station_without_device: "Virheellinen konfiguraatio. Jokaiselle asemalle tarvitaan laite (device).",
    one_station: "Yhden aseman asettelu n\xE4ytt\xE4\xE4 yhden aseman. Poista ylim\xE4\xE4r\xE4iset asemat tai valitse lista-asettelu.",
    choose_stations: "Lis\xE4\xE4 ties\xE4\xE4asemat kortin asetuksista",
    no_station: "Asemaa ei l\xF6ydy",
    no_stations: "{count} asemaa ei l\xF6ydy",
    no_sensors: "Antureita ei l\xF6ydy",
    no_readings: "Lukemat eiv\xE4t ole juuri nyt saatavilla"
  },
  labels: {
    grip: "Pito",
    road_temperature: "Tien l\xE4mp\xF6tila",
    air_temperature: "Ilman l\xE4mp\xF6tila",
    road_surface: "Tienpinta",
    wind: "Tuuli",
    gusts: "Puuskat",
    precipitation: "Sade",
    visibility: "N\xE4kyvyys",
    road_warning: "Ties\xE4\xE4varoitus"
  },
  tiles: {
    road: "Tie",
    air: "Ilma"
  },
  line: {
    warnings_one: "Ties\xE4\xE4varoitus 1 asemalla",
    warnings_other: "Ties\xE4\xE4varoitus {count} asemalla"
  },
  precipitation: {
    none: "Pouta",
    very_light: "Heikko sade",
    drizzle: "Tihku",
    rain: "Sade",
    snow: "Lumi",
    wet_sleet: "M\xE4rk\xE4 r\xE4nt\xE4",
    sleet: "R\xE4nt\xE4",
    hail: "Rakeita",
    ice_crystals: "J\xE4\xE4kiteit\xE4",
    snow_grains: "Lumijyv\xE4si\xE4",
    graupel: "Lumirakeita",
    freezing_drizzle: "J\xE4\xE4t\xE4v\xE4 tihku",
    freezing_rain: "J\xE4\xE4t\xE4v\xE4 sade",
    snow_or_sleet: "Lumi/r\xE4nt\xE4",
    heavy_rain: "Runsas sade",
    heavy_snow: "Runsas lumisade",
    heavy_sleet: "Runsas r\xE4nt\xE4",
    heavy_snow_or_sleet: "Runsas lumi/r\xE4nt\xE4"
  },
  editor: {
    layout: "Asettelu",
    layout_list: "Lista",
    layout_station: "Yksi asema",
    layout_line: "Rivi",
    title: "Otsikko",
    title_helper: "Tyhj\xE4ksi j\xE4tettyn\xE4 otsikkona n\xE4ytet\xE4\xE4n {title}. Jos sis\xE4ll\xF6ksi asetetaan v\xE4lily\xF6nti, otsikko piilotetaan. Ilman otsikkoa ja kuvaketta koko otsikkorivi piilotetaan.",
    icon: "Kuvake",
    icon_color: "V\xE4rit\xE4 kuvake tilan mukaan",
    stations: "Asemat",
    stations_helper: "Digitraffic Liven ties\xE4\xE4asemat. Yksi asema -asettelu n\xE4ytt\xE4\xE4 yhden aseman. Riviasettelu sallii monta asemaa ja n\xE4ytt\xE4\xE4 sen, jolla on heikoin pito.",
    device: "Ties\xE4\xE4asema",
    name: "Nimi",
    name_helper: "Korvaa aseman oman nimen",
    list_rows: "Listan suurin korkeus rivein\xE4",
    list_rows_helper: "Riveill\xE4 tarkoitetaan osiot-n\xE4kym\xE4n rivej\xE4. T\xE4t\xE4 pidempi lista vierii.",
    shown: "N\xE4ytett\xE4v\xE4t tiedot"
  },
  cameras: {
    name: "Kelikamerat",
    description: "Kelikameroiden uusimmat kuvat ja viimeinen vuorokausi yhdell\xE4 aikajanalla",
    invalid_configuration: "Virheellinen konfiguraatio. entitiesin on oltava lista kelikameroiden kuvaentiteettej\xE4.",
    title: "Kelikamerat",
    choose_cameras: "Lis\xE4\xE4 kelikamerat kortin asetuksista",
    not_found: "Kameraa ei l\xF6ydy",
    not_camera: "Ei ole kelikameran kuva",
    no_new: "Ei uusia kuvia",
    no_picture: "Ei kuvaa",
    no_history: "Aiempia kuvia ei saatu haettua",
    views: "Kameran kuvakulmat",
    all: "N\xE4yt\xE4 kaikki kamerat",
    play: "Toista",
    pause: "Keskeyt\xE4",
    time: "Kuvien aika",
    now: "Nyt",
    newest: "Uusin kuva",
    minutes_ago: "{minutes} min sitten",
    hours_ago: "{hours} t sitten",
    hours_minutes_ago: "{hours} t {minutes} min sitten",
    editor: {
      title: "Otsikko",
      title_helper: "Tyhj\xE4ksi j\xE4tettyn\xE4 otsikkona n\xE4ytet\xE4\xE4n {title}. Jos sis\xE4ll\xF6ksi asetetaan v\xE4lily\xF6nti, otsikko piilotetaan. Ilman otsikkoa ja kuvaketta koko otsikkorivi piilotetaan.",
      icon: "Kuvake",
      icon_helper: "Tyhj\xE4ksi j\xE4tettyn\xE4 kuvaketta ei n\xE4ytet\xE4",
      entities: "Kamerat",
      entities_helper: "Digitraffic Liven kelikameroiden kuvat. Yksi kamera n\xE4ytet\xE4\xE4n koko kortin levyisen\xE4. Muuten kuvat ovat ruudukossa, ja kuvan napautus suurentaa sen.",
      entity: "Kelikameran kuva",
      name: "Nimi",
      name_helper: "Korvaa kameran oman nimen"
    }
  }
};

// src/localize/localize.ts
var FILES = { "./languages/en.json": en_default, "./languages/fi.json": fi_default };
var LANGUAGES = Object.fromEntries(
  Object.entries(FILES).map(([path, table]) => [path.replace(/^.*\/|\.json$/g, "").toLowerCase(), table])
);
var LANGUAGE_CODES = Object.keys(LANGUAGES).sort();
function translate(language, key) {
  for (const code of languageCodes(language)) {
    const text = read(LANGUAGES[code], key);
    if (text !== void 0) {
      return text;
    }
  }
  return read(LANGUAGES.en, key) ?? key;
}
function languageCodes(language) {
  const tag = (language ?? "en").trim().toLowerCase().replace(/_/g, "-");
  const base = tag.split("-")[0];
  return tag === base ? [base] : [tag, base];
}
function read(table, key) {
  let value = table;
  for (const part of key.split(".")) {
    if (value === null || typeof value !== "object") {
      return void 0;
    }
    value = value[part];
  }
  return typeof value === "string" ? value : void 0;
}
function browserLanguage() {
  return document.documentElement.lang || navigator.language || "en";
}

// src/look.ts
var lookHeader = /* @__PURE__ */ (() => i`
    .look-header {
        flex: none;
        display: flex;
        align-items: center;
        gap: 8px;
        height: 32px;
        min-width: 0;
    }

    .look-title {
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 20px;
        line-height: 24px;
        font-weight: 400;
        color: var(--primary-text-color);
    }

    /* Flex boxes without a line height: an inline icon's line box sits it below the disc's centre. */
    .look-disc {
        flex: none;
        display: flex;
        align-items: center;
        justify-content: center;
        line-height: 0;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        background: color-mix(in srgb, var(--look-state, var(--secondary-text-color)) 16%, transparent);
        color: var(--look-state, var(--state-icon-color, var(--secondary-text-color)));
        --mdc-icon-size: 20px;
    }

    .look-disc ha-icon {
        display: flex;
    }

    /* The title's 24 px line ends 4 px above the row's end, so this line starts 2 px under it. */
    .look-sub {
        flex: none;
        min-width: 0;
        margin-top: -2px;
        font-size: 12px;
        line-height: 16px;
        color: var(--secondary-text-color);
    }

    /* Indented to the title: the disc and the gap. */
    .look-header:has(.look-disc) + .look-sub {
        padding-inline-start: 40px;
    }
`)();
var lookPills = /* @__PURE__ */ (() => i`
    .look-pills {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
    }

    .look-pill {
        font: inherit;
        font-size: 12px;
        line-height: 18px;
        border: 1px solid var(--divider-color);
        background: none;
        color: var(--primary-text-color);
        border-radius: 999px;
        padding: 3px 10px;
        white-space: nowrap;
        cursor: pointer;
    }

    .look-pill.on {
        border-color: var(--primary-color);
        color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 12%, transparent);
    }

    .look-pill:focus-visible {
        outline: 2px solid var(--primary-color);
        outline-offset: 1px;
    }

    @media (hover: hover) {
        .look-pill:not(.on):hover {
            border-color: var(--secondary-text-color);
        }
    }
`)();
var PROBLEM_ICONS = {
  /** Nothing has been chosen in the card's settings yet. */
  setup: "mdi:cog-outline",
  /** What is chosen doesn't exist, or the card can't draw it. */
  missing: "mdi:help-circle-outline",
  /** It exists, but has no data right now. */
  unavailable: "mdi:cloud-off-outline"
};
var IDS_GAP_PX = 6;
var IDS_EDGE_PX = 8;
var lookMessage = /* @__PURE__ */ (() => i`
    .look-message {
        flex: none;
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        font-size: 13px;
        line-height: 18px;
        color: var(--secondary-text-color);
        --mdc-icon-size: 20px;
    }

    .look-message > ha-icon {
        flex: none;
        display: flex;
    }

    .look-message-text {
        min-width: 0;
        overflow-wrap: anywhere;
    }

    .look-header + .look-message:not(.look-middle) {
        margin-top: 8px;
    }

    .look-message.look-middle {
        flex: 1 1 auto;
        box-sizing: border-box;
        justify-content: center;
        text-align: center;
    }

    .look-message.look-middle:not(.look-beside) {
        flex-direction: column;
        gap: 6px;
        --mdc-icon-size: 24px;
    }

    .look-plot > .look-message.look-middle {
        position: absolute;
        inset: 0;
        padding: 0 12px;
    }

    /* Beside its icon the text has one line, and the button after it stays whole. */
    .look-message.look-beside .look-message-text {
        display: flex;
        align-items: center;
        gap: 4px;
    }

    .look-message.look-beside .look-message-words {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    /* A 24 px target that leaves the line 18 px high. */
    .look-ids-button {
        flex: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        width: 24px;
        height: 24px;
        margin: -3px 0;
        padding: 0;
        border: 0;
        border-radius: 50%;
        vertical-align: middle;
        line-height: 0;
        background: none;
        color: inherit;
        cursor: pointer;
        --mdc-icon-size: 16px;
    }

    .look-ids-button ha-icon {
        display: flex;
    }

    .look-ids-button.look-pinned {
        background: color-mix(in srgb, var(--secondary-text-color) 16%, transparent);
    }

    .look-ids-button:focus-visible {
        outline: 2px solid var(--primary-color);
    }

    @media (hover: hover) {
        .look-ids-button:hover {
            background: color-mix(in srgb, var(--secondary-text-color) 16%, transparent);
        }
    }

    /* The tooltip's box, in the top layer, where no card clips it. */
    .look-ids {
        position: fixed;
        inset: auto;
        margin: 0;
        box-sizing: border-box;
        max-width: calc(100vw - 16px);
        padding: 6px 8px;
        border-radius: 8px;
        border: 1px solid var(--divider-color, rgba(127, 127, 127, 0.25));
        background: var(--card-background-color, #fff);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
        color: var(--primary-text-color);
        font-size: 11px;
        line-height: 15px;
        text-align: start;
        overflow-wrap: anywhere;
        user-select: text;
    }
`)();
var shownIds;
function hideIds() {
  shownIds?.togglePopover(false);
}
function showIds(button) {
  const popup = button.nextElementSibling;
  popup.togglePopover(true);
  const at = button.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = popup;
  const left = Math.min(at.left + at.width / 2 - width / 2, window.innerWidth - width - IDS_EDGE_PX);
  const above = at.top - IDS_GAP_PX - height;
  popup.style.left = `${Math.max(left, IDS_EDGE_PX)}px`;
  popup.style.top = `${above >= IDS_EDGE_PX ? above : at.bottom + IDS_GAP_PX}px`;
  shownIds = popup;
  window.addEventListener("scroll", hideIds, true);
}
function enterIds(event) {
  const button = event.currentTarget;
  button.popoverTargetElement = button.nextElementSibling;
  if (event.pointerType === "mouse" && !button.classList.contains("look-pinned")) showIds(button);
}
function leaveIds(event) {
  const button = event.currentTarget;
  if (event.pointerType === "mouse" && !button.classList.contains("look-pinned")) {
    button.nextElementSibling.togglePopover(false);
  }
}
function pinIds(event) {
  event.preventDefault();
  event.stopPropagation();
  const button = event.currentTarget;
  if (button.classList.toggle("look-pinned")) showIds(button);
  else button.nextElementSibling.togglePopover(false);
}
function closingIds(event) {
  if (event.newState !== "closed") return;
  const popup = event.currentTarget;
  popup.previousElementSibling?.classList.remove("look-pinned");
  if (shownIds === popup) {
    shownIds = void 0;
    window.removeEventListener("scroll", hideIds, true);
  }
}
function idsInfo(ids) {
  return b2`<button
            class="look-ids-button"
            type="button"
            aria-label=${ids.join(", ")}
            @pointerenter=${enterIds}
            @pointerleave=${leaveIds}
            @click=${pinIds}
        >
            <ha-icon icon="mdi:information-outline"></ha-icon>
        </button>
        <div class="look-ids" popover="auto" @beforetoggle=${closingIds} @click=${(event) => event.stopPropagation()}>
            ${ids.map((id) => b2`<div>${id}</div>`)}
        </div>`;
}
function message(classes, icon, text, ids) {
  return b2`<div class="look-message ${classes}">
        <ha-icon icon=${icon}></ha-icon>
        <div class="look-message-text">
            <span class="look-message-words" title=${classes.includes("look-beside") ? text : A}>${text}</span>
            ${ids.length ? idsInfo(ids) : A}
        </div>
    </div>`;
}
function problem(kind, text, { ids = [], beside = false } = {}) {
  return message(beside ? "look-middle look-beside" : "look-middle", PROBLEM_ICONS[kind], text, ids);
}

// src/pictures.ts
var Pictures = class {
  /** `changed` is called once a picture has loaded or failed. */
  constructor(changed) {
    this.changed = changed;
    this.slots = /* @__PURE__ */ new Map();
  }
  want(view, wanted) {
    const slot = this.slots.get(view) ?? {};
    this.slots.set(view, slot);
    slot.wanted = wanted;
    if (slot.failed && (slot.failed.key !== wanted.key || slot.failed.url !== wanted.url)) {
      slot.failed = void 0;
    }
    this.load(slot);
  }
  shown(view) {
    return this.slots.get(view)?.shown?.image;
  }
  failed(view) {
    return this.slots.get(view)?.failed !== void 0;
  }
  /** Whether the view has nothing on its way. */
  settled(view) {
    return this.slots.get(view)?.loading === void 0;
  }
  load(slot) {
    const { wanted } = slot;
    if (!wanted || slot.loading !== void 0 || slot.shown?.key === wanted.key || slot.failed) {
      return;
    }
    slot.loading = wanted.key;
    const image = new Image();
    const done = () => {
      slot.loading = void 0;
      this.load(slot);
      this.changed();
    };
    image.onload = () => {
      slot.shown = { key: wanted.key, image };
      done();
    };
    image.onerror = () => {
      if (slot.wanted?.key === wanted.key) {
        slot.failed = wanted;
      }
      done();
    };
    image.referrerPolicy = "no-referrer";
    image.alt = "";
    image.draggable = false;
    image.src = wanted.url;
  }
};

// src/editor-parts.ts
function helperOf(text, name, title = "") {
  const key = `editor.${name}_helper`;
  const helper = text(key);
  return helper === key ? void 0 : helper.replace("{title}", () => title);
}
var editorHelperStyle = /* @__PURE__ */ (() => i`
    .editor-helper {
        margin: 8px 0 24px;
        padding: 0 16px;
        font-size: 12px;
        line-height: 1.4;
        color: var(--secondary-text-color);
    }
`)();
var TYPING_MS = 350;
function typedOnly(after, before, texts) {
  const a3 = after ?? {};
  const b3 = before ?? {};
  const changed = [.../* @__PURE__ */ new Set([...Object.keys(a3), ...Object.keys(b3)])].filter((key) => JSON.stringify(a3[key]) !== JSON.stringify(b3[key]));
  return changed.length > 0 && changed.every((key) => texts.includes(key));
}
var Typing = class {
  constructor(host, send) {
    this.send = send;
    host.addEventListener("focusout", () => {
      if (this.pending !== void 0) this.now();
    });
  }
  /** A change made: a typed one waits, any other goes now. */
  changed(typed) {
    window.clearTimeout(this.pending);
    if (typed) this.pending = window.setTimeout(() => this.now(), TYPING_MS);
    else this.now();
  }
  now() {
    window.clearTimeout(this.pending);
    this.pending = void 0;
    this.send();
  }
};

// src/road-cameras-editor.ts
var RoadCamerasCardEditor = class extends i4 {
  constructor() {
    super(...arguments);
    this.config = { type: "custom:road-cameras-card", entities: [] };
    this.typing = new Typing(this, () => this.send());
  }
  setConfig(config) {
    this.config = { ...config };
  }
  render() {
    if (!this.hass) {
      return A;
    }
    const text = (key) => this.text(key);
    return b2`<ha-form
                .hass=${this.hass}
                .data=${{ icon: CAMERAS_ICON, ...this.config, entities: viewsOf(this.config.entities) }}
                .schema=${this.schema()}
                .computeLabel=${(entry) => text(`editor.${entry.name}`)}
                .computeHelper=${(entry) => entry.name === "entities" ? void 0 : helperOf(text, entry.name, text("title"))}
                @value-changed=${this.valueChanged}
            ></ha-form>
            <p class="editor-helper">${text("editor.entities_helper")}</p>`;
  }
  schema() {
    return [
      { name: "title", selector: { text: {} } },
      { name: "icon", selector: { icon: {} } },
      {
        name: "entities",
        required: true,
        selector: {
          object: {
            multiple: true,
            label_field: "entity",
            description_field: "name",
            fields: {
              entity: {
                label: this.text("editor.entity"),
                required: true,
                selector: { entity: { filter: { integration: PLATFORM, domain: "image" } } }
              },
              // A field inside the object selector takes its helper from here, as ha-form's computeHelper doesn't reach it.
              name: { label: this.text("editor.name"), description: this.text("editor.name_helper"), selector: { text: {} } }
            }
          }
        }
      }
    ];
  }
  valueChanged(event) {
    event.stopPropagation();
    const { value } = event.detail;
    const order = [...Object.keys(this.config).filter((key) => key in value), ...Object.keys(value)];
    const config = Object.fromEntries(order.map((key) => [key, value[key]]));
    config.entities = viewsOf(value.entities).map(({ entity, name }) => name ? { entity, name } : entity);
    config.icon ?? (config.icon = "");
    if (config.icon === CAMERAS_ICON) {
      delete config.icon;
    }
    if (!config.title) {
      delete config.title;
    }
    const waits = typedOnly(config, this.config, ["title"]);
    this.config = config;
    this.typing.changed(waits);
  }
  send() {
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: this.config }, bubbles: true, composed: true }));
  }
  text(key) {
    const own = `cameras.${key}`;
    const text = translate(this.hass?.locale?.language ?? this.hass?.language ?? browserLanguage(), own);
    return text === own ? key : text;
  }
};
RoadCamerasCardEditor.styles = editorHelperStyle;
__decorateClass([
  n4({ attribute: false })
], RoadCamerasCardEditor.prototype, "hass", 2);
__decorateClass([
  r5()
], RoadCamerasCardEditor.prototype, "config", 2);
if (!customElements.get("road-cameras-card-editor")) {
  customElements.define("road-cameras-card-editor", RoadCamerasCardEditor);
}

// src/side-scroll.ts
var DRAG_PX = 4;
var FADE_PX = 24;
var sideScrollStyles = /* @__PURE__ */ (() => i`
    .look-side-scroll {
        display: flex;
        flex-wrap: nowrap;
        overflow-x: auto;
        overflow-y: hidden;
        scrollbar-width: none;
        overscroll-behavior-x: contain;
    }
    .look-side-scroll::-webkit-scrollbar {
        display: none;
    }
    .look-side-scroll > * {
        flex: none;
    }
    .look-side-scroll.look-dragging {
        cursor: grabbing;
        user-select: none;
    }
    .look-side-scroll.look-fade-left {
        mask-image: linear-gradient(to right, transparent, #000 ${FADE_PX}px);
    }
    .look-side-scroll.look-fade-right {
        mask-image: linear-gradient(to left, transparent, #000 ${FADE_PX}px);
    }
    .look-side-scroll.look-fade-left.look-fade-right {
        mask-image: linear-gradient(to right, transparent, #000 ${FADE_PX}px, #000 calc(100% - ${FADE_PX}px), transparent);
    }
`)();
function markSides(row) {
  const hidden = row.scrollWidth - row.clientWidth;
  row.classList.toggle("look-fade-left", hidden > 1 && row.scrollLeft > 1);
  row.classList.toggle("look-fade-right", hidden > 1 && hidden - row.scrollLeft > 1);
}
function clearOfFades(rowLeft, rowWidth, scrollLeft, buttonLeft, buttonWidth) {
  const start = buttonLeft - rowLeft + scrollLeft;
  if (start - FADE_PX < scrollLeft) return Math.max(0, start - FADE_PX);
  if (start + buttonWidth + FADE_PX > scrollLeft + rowWidth) return start + buttonWidth + FADE_PX - rowWidth;
  return scrollLeft;
}
var SideScroll = class {
  constructor(host, rows) {
    this.rows = rows;
    this.followed = /* @__PURE__ */ new WeakSet();
    this.resizes = typeof ResizeObserver === "undefined" ? void 0 : new ResizeObserver((entries) => entries.forEach((e5) => markSides(e5.target)));
    host.addController(this);
  }
  hostUpdated() {
    for (const row of this.rows()) {
      if (!this.followed.has(row)) {
        this.followed.add(row);
        this.follow(row);
      }
      markSides(row);
    }
  }
  /** A host moved back into the page observes its rows again, as disconnecting it stopped every observation. */
  hostConnected() {
    for (const row of this.rows()) this.resizes?.observe(row);
  }
  hostDisconnected() {
    this.resizes?.disconnect();
  }
  follow(row) {
    this.resizes?.observe(row);
    row.addEventListener("scroll", () => markSides(row), { passive: true });
    let start;
    let dragged = false;
    row.addEventListener("pointerdown", (event) => {
      if (event.pointerType !== "mouse" || event.button !== 0 || row.scrollWidth <= row.clientWidth) return;
      start = { x: event.clientX, left: row.scrollLeft, id: event.pointerId };
      dragged = false;
    });
    row.addEventListener("pointermove", (event) => {
      if (!start || event.pointerId !== start.id) return;
      const moved = event.clientX - start.x;
      if (!dragged && Math.abs(moved) < DRAG_PX) return;
      if (!dragged) {
        dragged = true;
        try {
          row.setPointerCapture(event.pointerId);
        } catch {
        }
        row.classList.add("look-dragging");
      }
      row.scrollLeft = start.left - moved;
    });
    const end = () => {
      start = void 0;
      row.classList.remove("look-dragging");
    };
    row.addEventListener("pointerup", end);
    row.addEventListener("pointercancel", end);
    row.addEventListener(
      "click",
      (event) => {
        if (dragged) {
          dragged = false;
          event.stopPropagation();
          event.preventDefault();
          return;
        }
        const button = event.target.closest("button");
        if (!button || button.parentElement !== row) return;
        const rowBox = row.getBoundingClientRect();
        const box = button.getBoundingClientRect();
        const left = clearOfFades(rowBox.left, row.clientWidth, row.scrollLeft, box.left, box.width);
        const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        if (left !== row.scrollLeft) row.scrollTo({ left, behavior: still ? "auto" : "smooth" });
      },
      true
    );
  }
};

// src/road-cameras-card.ts
var ICONS = {
  not_found: "mdi:help-circle-outline",
  not_camera: "mdi:help-circle-outline",
  no_new: "mdi:cloud-off-outline",
  no_picture: "mdi:cloud-off-outline"
};
var PLAY_MS = 170;
var STILL_MS = 400;
var IDLE_MS = 5 * 6e4;
var MINUTE_MS = 6e4;
var OLD = 90 * 60;
var TOUCH_SLACK_PX = 6;
var NEAR_SHAPE = 0.1;
var isWrong = (without) => without === "not_found" || without === "not_camera";
var clocks = /* @__PURE__ */ new Map();
var RoadCamerasCard = class extends i4 {
  constructor() {
    super();
    this.at = null;
    this.playing = false;
    this.still = true;
    this.now = Date.now() / 1e3;
    this.pictures = new Pictures(() => this.pictureLoaded());
    this.histories = /* @__PURE__ */ new Map();
    /** The cameras whose history is on its way, and those whose last read failed, with the newest picture there was then. */
    this.asking = /* @__PURE__ */ new Set();
    this.failed = /* @__PURE__ */ new Map();
    this.stepDue = false;
    this.goLive = () => {
      this.pause();
      clearTimeout(this.stillTimer);
      clearTimeout(this.idleTimer);
      this.still = true;
      this.at = null;
    };
    this.grab = (event) => {
      if (event.button !== 0) {
        return;
      }
      const track = event.currentTarget;
      const { pointerId, clientX: from } = event;
      const to = (x2) => {
        const box = track.getBoundingClientRect();
        this.seek(this.end - DAY + Math.min(Math.max((x2 - box.left) / box.width, 0), 1) * DAY);
      };
      let moving = event.pointerType !== "touch";
      const move = (moved) => {
        moving || (moving = Math.abs(moved.clientX - from) >= TOUCH_SLACK_PX);
        if (moving) {
          to(moved.clientX);
        }
      };
      const lift = (lifted) => to(lifted.clientX);
      track.setPointerCapture(pointerId);
      track.addEventListener("pointermove", move);
      track.addEventListener("pointerup", lift);
      track.addEventListener(
        "lostpointercapture",
        () => {
          track.removeEventListener("pointermove", move);
          track.removeEventListener("pointerup", lift);
        },
        { once: true }
      );
      if (moving) {
        to(from);
      }
    };
    this.moveByKey = (event) => {
      const { end } = this;
      const time = this.at ?? end;
      const targets = {
        ArrowLeft: time - STEP,
        ArrowDown: time - STEP,
        ArrowRight: time + STEP,
        ArrowUp: time + STEP,
        PageDown: time - 6 * STEP,
        PageUp: time + 6 * STEP,
        Home: end - DAY,
        End: end
      };
      const target = targets[event.key];
      if (target !== void 0) {
        event.preventDefault();
        this.seek(target);
      }
    };
    this.shrink = () => {
      this.enlarged = void 0;
      this.waitIdle();
      if (this.at !== null) {
        void this.askHistory();
      }
      void this.focusOn(`[data-view="${this.opened}"]`);
    };
    this.keyPressed = (event) => {
      if (event.key === "Escape" && this.enlarged && viewsOf(this.config?.entities).length > 1) {
        event.stopPropagation();
        this.shrink();
      }
    };
    new SideScroll(this, () => this.renderRoot.querySelectorAll(".look-side-scroll"));
  }
  static getConfigElement() {
    return document.createElement("road-cameras-card-editor");
  }
  /** Offers the first few views there are when the card is added from the picker. */
  static getStubConfig(hass) {
    return { entities: hass ? cameraViews(hass).slice(0, 4) : [] };
  }
  setConfig(config) {
    const entities = config?.entities;
    const isView = (view) => typeof (typeof view === "object" ? view?.entity : view) === "string";
    if (!config || entities != null && !(Array.isArray(entities) && entities.every(isView))) {
      throw new Error(translate(browserLanguage(), "cameras.invalid_configuration"));
    }
    this.config = {
      ...config,
      // YAML reads a title or a name such as 2026 as a number.
      entities: viewsOf(config.entities).map(({ entity, name }) => ({ entity, name: name == null ? void 0 : String(name) })),
      title: config.title == null ? void 0 : String(config.title),
      icon: typeof config.icon === "string" ? config.icon : void 0
    };
    this.enlarged = void 0;
  }
  /** In units of 50 px, for a masonry view. */
  getCardSize() {
    return Math.ceil(this.config ? heightOf(this.config) / 50 : 1);
  }
  /** The height follows from the number of views, so its rows can't be changed. Narrower than a section, the names would be cut. */
  getGridOptions() {
    const rows = this.config ? rowsOf(this.config) : 6;
    return { columns: 12, min_columns: 12, max_columns: 12, rows, min_rows: rows, max_rows: rows };
  }
  connectedCallback() {
    super.connectedCallback();
    this.now = Date.now() / 1e3;
    this.minutes = setInterval(() => this.now = Date.now() / 1e3, MINUTE_MS);
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    clearInterval(this.minutes);
    this.goLive();
  }
  shouldUpdate(changed) {
    const before = changed.get("hass");
    const { hass } = this;
    if (changed.size > 1 || !before || !hass) {
      return true;
    }
    const parts = ["locale", "language", "entities", "devices", "config", "formatEntityName"];
    return parts.some((part) => before[part] !== hass[part]) || this.known().some((view) => before.states[view] !== hass.states[view]);
  }
  willUpdate(changed) {
    const { hass } = this;
    if (!hass || !this.config) {
      return;
    }
    if (changed.has("hass")) {
      this.now = Date.now() / 1e3;
    }
    if (this.at !== null && this.at < this.end - DAY) {
      this.at = this.end - DAY;
    }
    for (const view of this.visible()) {
      this.wantPicture(hass, view);
    }
  }
  updated(changed) {
    if (changed.has("hass") && (this.at !== null || this.enlarged)) {
      void this.askHistory();
    }
  }
  render() {
    const { config, hass } = this;
    if (!config || !hass) {
      return A;
    }
    const height = this.layout === "grid" ? "100%" : `${heightOf(config)}px`;
    return b2`<ha-card style="height: ${height}" @keydown=${this.keyPressed}>
            ${this.renderHeader(config)}${this.renderProblem(config, hass) ?? this.renderCameras(config, hass)}
        </ha-card>`;
  }
  /** What keeps the card from showing anything: no views chosen, or none of them a road camera's. */
  renderProblem(config, hass) {
    const ids = viewsOf(config.entities).map(({ entity }) => entity);
    if (!ids.length) {
      return problem("setup", this.text("choose_cameras"));
    }
    const wrong = ids.map((view) => this.noPicture(hass, view));
    return wrong.every(isWrong) ? problem("missing", this.text(wrong[0]), { ids }) : void 0;
  }
  renderHeader(config) {
    const title = config.title?.trim() ?? this.text("title");
    const icon = iconOf(config);
    if (!title && !icon) {
      return A;
    }
    return b2`<div class="look-header">
            ${icon ? b2`<span class="look-disc"><ha-icon icon=${icon}></ha-icon></span>` : A}
            <span class="look-title" title=${title}>${title}</span>
        </div>`;
  }
  renderCameras(config, hass) {
    const view = this.big;
    if (!view) {
      return b2`<div class="grid">${viewsOf(config.entities).map(({ entity }) => this.renderTile(hass, entity))}</div>
                ${this.renderCompactTimeline(hass)}`;
    }
    const others = viewsBeside(hass, view);
    return b2`${this.renderEnlarged(config, hass, view)}
        ${others.length > 1 ? b2`<div class="views look-pills look-side-scroll" role="group" aria-label=${this.text("views")}>
                      ${others.map(
      (other) => b2`<button
                                  class="look-pill ${other === view ? "on" : ""}"
                                  aria-pressed=${other === view ? "true" : "false"}
                                  @click=${() => this.enlarge(other)}
                              >
                                  ${nameOf(hass, other, "entity") || wholeName(hass, other)}
                              </button>`
    )}
                  </div>` : A}
        ${hasFullTimeline(config) ? this.renderFullTimeline(hass) : this.renderCompactTimeline(hass)}`;
  }
  renderTile(hass, view) {
    const without = this.noPicture(hass, view);
    const inner = b2`${this.renderPicture(view, without)}${this.renderPlate(hass, view, this.viewName(hass, view), without)}`;
    return isWrong(without) ? b2`<div class="picture">${inner}</div>` : b2`<button class="picture" title=${wholeName(hass, view)} data-view=${view} @click=${() => this.enlarge(view)}>
                  ${inner}
              </button>`;
  }
  renderEnlarged(config, hass, view) {
    const without = this.noPicture(hass, view);
    const alone = viewsOf(config.entities).length === 1;
    const image = this.pictures.shown(view);
    const shape = image?.naturalHeight ? image.naturalWidth / image.naturalHeight / (16 / 9) : 1;
    const own = alone ? viewsOf(config.entities).find(({ entity }) => entity === view)?.name?.trim() : void 0;
    const name = own || nameOf(hass, view, "device");
    return b2`<div class="picture enlarged ${Math.abs(shape - 1) > NEAR_SHAPE ? "whole" : ""}">
            ${this.renderPicture(view, without)}${this.renderPlate(hass, view, name, without)}
            ${alone ? A : b2`<button class="cover" tabindex="-1" aria-hidden="true" title=${name} @click=${this.shrink}></button>
                          <button class="round corner" aria-label=${this.text("all")} title=${this.text("all")} @click=${this.shrink}>
                              <ha-icon icon="mdi:view-grid-outline"></ha-icon>
                          </button>`}
        </div>`;
  }
  renderPicture(view, without) {
    if (!without) {
      return b2`${this.pictures.shown(view) ?? A}`;
    }
    return b2`<div class="none look-message look-middle">
            <ha-icon icon=${ICONS[without]}></ha-icon>
            <span class="look-message-text">${this.text(without)}${isWrong(without) ? idsInfo([view]) : A}</span>
        </div>`;
  }
  renderPlate(hass, view, name, without) {
    if (!name) {
      return A;
    }
    const time = without ? void 0 : newestTime(hass, view);
    const age = time === void 0 ? 0 : this.now - time;
    return b2`<span class="plate"
            ><span class="name" title=${name}>${name}</span>${this.at === null && age > OLD ? b2`<span class="old">${this.text("hours_ago", { hours: Math.round(age / 3600) })}</span>` : A}</span
        >`;
  }
  renderCompactTimeline(hass) {
    return b2`<div class="line compact">
            ${this.renderPlay()}${this.renderTime(hass)}${this.renderRail(hass)}${this.renderNow()}
        </div>`;
  }
  renderFullTimeline(hass) {
    const { end } = this;
    const light = lightOf(this.daylight(hass), end - DAY, end);
    return b2`<div class="full">
            <div class="line">
                ${this.renderPlay()}${this.renderTime(hass)}
                <span class="ago" title=${this.ago()}>${this.ago()}</span>
                ${this.renderNow()}
            </div>
            ${this.renderRail(hass)}
            <div class="axis ${this.historyFailed(hass) ? "without" : ""}">
                <span>${this.clock(end - DAY)}</span>
                ${light ? b2`<span class="light" style="--at: ${this.place((light.from + light.to) / 2)}">
                              <ha-icon icon=${light.kind === "day" ? "mdi:white-balance-sunny" : "mdi:weather-night"}></ha-icon
                              >${this.clock(light.from)}–${this.clock(light.to)}
                          </span>` : A}
                <span>${this.clock(end)}</span>
            </div>
        </div>`;
  }
  renderPlay() {
    const label = this.text(this.playing ? "pause" : "play");
    return b2`<button class="round" aria-label=${label} title=${label} @click=${() => this.playing ? this.pause() : this.play()}>
            <ha-icon icon=${this.playing ? "mdi:pause" : "mdi:play"}></ha-icon>
        </button>`;
  }
  renderNow() {
    const live = this.at === null;
    return b2`<button class="look-pill now ${live ? "on" : ""}" aria-pressed=${live ? "true" : "false"} @click=${this.goLive}>
            ${this.text("now")}
        </button>`;
  }
  /** The time looked at. For the newest pictures it is the enlarged one's own, or the newest one's in the grid. */
  renderTime(hass) {
    const time = this.at ?? (this.big ? newestTime(hass, this.big) : void 0) ?? this.end;
    const room = this.clockFormat().resolvedOptions().hour12 ? "7.3ch" : "4.5ch";
    return b2`<span class="time" style="min-width: ${room}">${this.clock(time)}</span>`;
  }
  renderRail(hass) {
    if (this.historyFailed(hass)) {
      return b2`<div class="rail-failed look-message" title=${this.text("no_history")}>
                <ha-icon icon=${ICONS.no_picture}></ha-icon><span>${this.text("no_history")}</span>
            </div>`;
    }
    const { end } = this;
    const time = this.at ?? end;
    return b2`<div class="track" @pointerdown=${this.grab}>
            <div class="rail"></div>
            ${this.daylight(hass).map(([from, to]) => b2`<div class="day" style="left: ${this.place(from)}; right: calc(100% - ${this.place(to)})"></div>`)}
            <span
                class="knob"
                role="slider"
                tabindex="0"
                aria-label=${this.text("time")}
                aria-valuemin=${end - DAY}
                aria-valuemax=${end}
                aria-valuenow=${time}
                aria-valuetext=${`${this.clock(time)}, ${this.ago()}`}
                style="left: ${this.place(time)}"
                @keydown=${this.moveByKey}
            ></span>
        </div>`;
  }
  /* ---- What is shown ---- */
  /** The view drawn large: the one tapped, or the only one the card has. */
  get big() {
    const views = viewsOf(this.config?.entities);
    return this.enlarged ?? (views.length === 1 ? views[0].entity : void 0);
  }
  visible() {
    return this.big ? [this.big] : viewsOf(this.config?.entities).map(({ entity }) => entity);
  }
  /** The views a change of which can change the card. */
  known() {
    const beside = this.hass && this.big ? viewsBeside(this.hass, this.big) : [];
    return [...viewsOf(this.config?.entities).map(({ entity }) => entity), ...beside];
  }
  /** The timeline's end, the newest picture there is. */
  get end() {
    const times = this.hass ? this.known().map((view) => newestTime(this.hass, view) ?? 0) : [];
    return Math.max(0, ...times) || Math.floor(this.now / 60) * 60;
  }
  viewName(hass, view) {
    const views = viewsOf(this.config?.entities);
    const shown = views.map(({ entity }) => entity);
    return views.find(({ entity }) => entity === view)?.name?.trim() || shortName(hass, view, shown);
  }
  noPicture(hass, view) {
    const entry = hass.entities?.[view];
    if (!entry && !hass.states[view]) {
      return "not_found";
    }
    if (entry?.platform !== PLATFORM || !view.startsWith("image.")) {
      return "not_camera";
    }
    if (this.at === null) {
      return newestTime(hass, view) === void 0 ? "no_new" : this.pictures.failed(view) ? "no_picture" : void 0;
    }
    const history = this.historyOf(hass, view);
    const camera = cameraOf(hass, view);
    const waiting = !history && camera !== void 0 && !this.failed.has(camera);
    return waiting || history && pictureAt(history, this.at) && !this.pictures.failed(view) ? void 0 : "no_picture";
  }
  wantPicture(hass, view) {
    const entity = hass.states[view];
    if (this.at === null) {
      const address = entity?.attributes.entity_picture;
      if (typeof address === "string" && newestTime(hass, view) !== void 0) {
        const url = `${address}${address.includes("?") ? "&" : "?"}state=${encodeURIComponent(entity.state)}`;
        this.pictures.want(view, { key: entity.state, url: hass.hassUrl?.(url) ?? url });
      }
      return;
    }
    const picture = pictureAt(this.historyOf(hass, view) ?? [], this.at);
    if (picture) {
      const whole = view === this.big && this.still && !this.playing;
      const url = whole ? picture[1] : `${picture[1]}&thumbnail=true`;
      this.pictures.want(view, { key: url, url });
    }
  }
  pictureLoaded() {
    this.requestUpdate();
    this.stepOn();
  }
  /* ---- The history ---- */
  historyOf(hass, view) {
    const history = this.histories.get(cameraOf(hass, view) ?? "");
    return history && (history.pictures[view] ?? []);
  }
  /** Whether none of the cameras shown has a history, and at least one's couldn't be read. */
  historyFailed(hass) {
    const cameras = this.visible().map((view) => cameraOf(hass, view) ?? "");
    return cameras.some((camera) => this.failed.has(camera)) && !cameras.some((camera) => this.histories.has(camera));
  }
  /**
   * Reads the history of each camera shown, unless the one there is has its newest picture already. One that failed is
   * asked again only after a new picture or when `again`, as a drag of the timeline comes here on every move.
   */
  async askHistory(again = false) {
    const { hass } = this;
    if (!hass?.callWS) {
      return;
    }
    const views = new Map(this.visible().map((view) => [cameraOf(hass, view), view]));
    await Promise.all(
      [...views].map(async ([camera, view]) => {
        if (!camera || hass.entities?.[view]?.platform !== PLATFORM || this.asking.has(camera)) {
          return;
        }
        const newest = Math.max(0, ...viewsBeside(hass, view).map((beside) => newestTime(hass, beside) ?? 0));
        if (this.histories.get(camera)?.newest === newest || !again && this.failed.get(camera) === newest) {
          return;
        }
        this.asking.add(camera);
        this.failed.delete(camera);
        try {
          const { pictures } = await hass.callWS({
            type: `${PLATFORM}/camera_history`,
            entity_id: view
          });
          this.histories.set(camera, { newest, pictures });
        } catch (error) {
          console.warn("road-cameras-card: the earlier pictures couldn't be read:", error);
          this.failed.set(camera, newest);
        } finally {
          this.asking.delete(camera);
        }
        this.requestUpdate();
        this.stepOn();
      })
    );
    if (this.hass && this.at !== null && this.historyFailed(this.hass)) {
      this.goLive();
    }
  }
  /* ---- The timeline ---- */
  moveTo(time) {
    this.at = stepAt(time, this.end);
    this.still = false;
    clearTimeout(this.stillTimer);
    this.waitIdle();
    if (this.at === null) {
      this.pause();
      this.still = true;
      return;
    }
    this.stillTimer = setTimeout(() => this.still = true, STILL_MS);
  }
  /** Goes back to the newest pictures once the card has been left alone in the past. */
  waitIdle() {
    clearTimeout(this.idleTimer);
    if (this.at !== null) {
      this.idleTimer = setTimeout(this.goLive, IDLE_MS);
    }
  }
  /** A time chosen by hand, which stops the playing. */
  seek(time) {
    const looksBack = this.at === null;
    this.pause();
    this.moveTo(time);
    void this.askHistory(looksBack);
  }
  play() {
    this.playing = true;
    this.moveTo(this.at ?? this.end - DAY);
    void this.askHistory(true);
    this.waitStep();
  }
  waitStep() {
    clearTimeout(this.player);
    this.stepDue = false;
    this.player = setTimeout(() => {
      this.stepDue = true;
      this.stepOn();
    }, PLAY_MS);
  }
  /** Takes the next step once the last one has been shown long enough and its pictures have arrived. */
  stepOn() {
    if (!this.playing || !this.stepDue || !this.hass || this.at === null) {
      return;
    }
    const waiting = this.visible().some((view) => {
      const camera = cameraOf(this.hass, view);
      return !this.pictures.settled(view) || camera !== void 0 && this.asking.has(camera) && !this.histories.has(camera);
    });
    if (waiting) {
      return;
    }
    this.moveTo(this.at + STEP);
    if (this.playing) {
      this.waitStep();
    }
  }
  pause() {
    clearTimeout(this.player);
    this.playing = false;
  }
  /* ---- Enlarging ---- */
  enlarge(view) {
    const opened = !this.big;
    this.enlarged = view;
    this.waitIdle();
    void this.askHistory(true);
    if (opened) {
      this.opened = view;
      void this.focusOn(".corner");
    }
  }
  async focusOn(selector) {
    await this.updateComplete;
    this.renderRoot.querySelector(selector)?.focus({ preventScroll: true });
  }
  /* ---- Texts ---- */
  /** Where a time is on the timeline. */
  place(time) {
    return `${((time - this.end + DAY) / DAY * 100).toFixed(3)}%`;
  }
  daylight(hass) {
    const { latitude, longitude } = hass.config ?? {};
    if (latitude === void 0 || longitude === void 0) {
      return [];
    }
    const { end } = this;
    const key = [end, latitude, longitude].join();
    if (this.lit?.key !== key) {
      this.lit = { key, stretches: daylight(end - DAY, end, latitude, longitude) };
    }
    return this.lit.stretches;
  }
  ago() {
    if (this.at === null) {
      const time = this.hass && this.big ? newestTime(this.hass, this.big) : void 0;
      return this.text(this.big && time === void 0 ? "no_new" : "newest");
    }
    const all = Math.max(0, Math.round((this.now - this.at) / 60));
    const [hours, minutes] = [Math.floor(all / 60), all % 60];
    return this.text(hours ? minutes ? "hours_minutes_ago" : "hours_ago" : "minutes_ago", { hours, minutes });
  }
  clock(time) {
    return this.clockFormat().format(time * 1e3);
  }
  /** "system" follows the browser's own locale, as Home Assistant itself does, not the language Home Assistant is in. */
  clockFormat() {
    const { locale, config } = this.hass ?? {};
    const chosen = locale?.time_format;
    const timeZone = locale?.time_zone === "server" ? config?.time_zone : void 0;
    const language = chosen === "system" ? void 0 : this.language();
    const key = [language, chosen, timeZone].join();
    let format = clocks.get(key);
    if (!format) {
      const hour12 = chosen === "12" ? true : chosen === "24" ? false : void 0;
      format = new Intl.DateTimeFormat(language, { hour: "numeric", minute: "2-digit", hour12, timeZone });
      clocks.set(key, format);
    }
    return format;
  }
  text(key, values = {}) {
    return translate(this.language(), `cameras.${key}`).replace(/\{(\w+)\}/g, (whole, name) => String(values[name] ?? whole));
  }
  language() {
    return this.hass?.locale?.language ?? this.hass?.language ?? browserLanguage();
  }
};
RoadCamerasCard.styles = [
  lookHeader,
  lookPills,
  lookMessage,
  sideScrollStyles,
  i`
            :host {
                display: block;
                height: 100%;
                container-type: inline-size;
                --quiet: var(--secondary-text-color);
                --plate: color-mix(in srgb, var(--card-background-color, #fff) 85%, transparent);
            }

            ha-card {
                box-sizing: border-box;
                display: flex;
                flex-direction: column;
                padding: 16px;
                overflow: hidden;
                color: var(--primary-text-color);
                font-variant-numeric: tabular-nums;
                transition: none;
            }

            @container (max-width: 399px) {
                ha-card {
                    padding: 12px;
                }
            }

            button {
                margin: 0;
                font: inherit;
                cursor: pointer;
            }

            .look-header {
                margin-bottom: 8px;
            }

            /* ---- The pictures ---- */

            .grid {
                flex: 1 1 0;
                min-height: 0;
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                grid-auto-rows: minmax(0, 1fr);
                gap: 8px;
            }

            /* Two views have the whole width each. */
            .grid:has(> :nth-child(2):last-child) {
                grid-template-columns: minmax(0, 1fr);
            }

            .picture {
                position: relative;
                display: block;
                box-sizing: border-box;
                width: 100%;
                min-height: 0;
                padding: 0;
                border: 0;
                border-radius: 8px;
                overflow: hidden;
                text-align: start;
                color: inherit;
                background: color-mix(in srgb, var(--quiet) 12%, transparent);
            }

            /* The road is in the lower part of a picture, so what is cut off is mostly sky. */
            .picture img {
                position: absolute;
                inset: 0;
                width: 100%;
                height: 100%;
                object-fit: cover;
                object-position: 50% 75%;
            }

            .enlarged {
                flex: 0 1 auto;
                aspect-ratio: 16 / 9;
                margin-bottom: 8px;
            }

            .enlarged.whole img {
                object-fit: contain;
                object-position: center;
            }

            .plate {
                position: absolute;
                left: 6px;
                bottom: 6px;
                box-sizing: border-box;
                max-width: calc(100% - 12px);
                display: flex;
                gap: 5px;
                padding: 0 7px;
                border-radius: 9px;
                background: var(--plate);
                font-size: 12px;
                line-height: 18px;
                white-space: nowrap;
            }

            .enlarged .plate {
                left: 10px;
                bottom: 10px;
                max-width: calc(100% - 20px);
                font-size: 13px;
            }

            .name {
                min-width: 0;
                overflow: hidden;
                text-overflow: ellipsis;
            }

            .old {
                flex: none;
                color: var(--warning-color, #ffa600);
            }

            .none {
                position: absolute;
                inset: 0 0 20px;
                padding: 0 8px;
            }

            .cover {
                position: absolute;
                inset: 0;
                padding: 0;
                border: 0;
                background: none;
            }

            .round {
                flex: none;
                display: flex;
                align-items: center;
                justify-content: center;
                width: 32px;
                height: 32px;
                padding: 0;
                border: 0;
                border-radius: 50%;
                line-height: 0;
                color: var(--quiet);
                background: none;
                --mdc-icon-size: 20px;
            }

            .round ha-icon {
                display: flex;
            }

            .corner {
                position: absolute;
                top: 10px;
                right: 10px;
                background: var(--plate);
            }

            /* In the middle of the room between the picture and the timeline. */
            .views {
                flex: none;
                margin-block: auto;
            }

            /* Drawn inside the pill, as the row cuts off what is outside it. */
            .views .look-pill:focus-visible {
                outline-offset: -2px;
            }

            /* ---- The timeline ---- */

            .line {
                display: flex;
                align-items: center;
                gap: 8px;
                /* The play button's icon starts where the pictures do. */
                margin-inline-start: -6px;
            }

            .compact {
                flex: none;
                margin-top: 8px;
                margin-bottom: -4px;
            }

            .full {
                flex: none;
                padding-top: 6px;
            }

            .enlarged + .compact,
            .enlarged + .full {
                margin-top: auto;
            }

            .time {
                flex: none;
                font-size: 16px;
                line-height: 24px;
            }

            .compact .time {
                font-size: 14px;
            }

            .ago {
                flex: 1 1 0;
                min-width: 0;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
                font-size: 12px;
                line-height: 18px;
                color: var(--quiet);
            }

            .now {
                flex: none;
            }

            .track {
                position: relative;
                height: 32px;
                touch-action: pan-y;
                user-select: none;
                -webkit-user-select: none;
                cursor: pointer;
            }

            /* The knob is whole at both ends. */
            .compact .track {
                flex: 1 1 0;
                min-width: 0;
                margin: 0 7px;
            }

            .rail,
            .day {
                position: absolute;
                top: 14px;
                height: 4px;
                border-radius: 2px;
            }

            .rail {
                inset-inline: 0;
                background: color-mix(in srgb, var(--quiet) 24%, transparent);
            }

            .day {
                background: color-mix(in srgb, var(--quiet) 85%, transparent);
            }

            .knob {
                position: absolute;
                top: 9px;
                width: 14px;
                height: 14px;
                margin-left: -7px;
                border-radius: 50%;
                background: var(--primary-color);
                box-shadow: 0 0 3px rgba(0, 0, 0, 0.5);
            }

            .rail-failed {
                height: 32px;
            }

            .rail-failed > span {
                min-width: 0;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            .compact .rail-failed {
                flex: 1 1 0;
                min-width: 0;
            }

            .axis {
                position: relative;
                display: flex;
                justify-content: space-between;
                height: 18px;
                margin-top: -6px;
                font-size: 10.5px;
                line-height: 18px;
                color: var(--quiet);
                --mdc-icon-size: 12px;
            }

            .axis.without {
                visibility: hidden;
            }

            /* Kept clear of the times at the axis's ends. */
            .light {
                position: absolute;
                left: clamp(80px, var(--at), calc(100% - 80px));
                transform: translateX(-50%);
                display: flex;
                align-items: center;
                gap: 3px;
                white-space: nowrap;
            }

            .light ha-icon {
                display: flex;
            }

            button.picture:focus-visible {
                outline: 2px solid var(--primary-color);
                outline-offset: 1px;
            }

            /* As wide as the card. */
            .grid > :nth-child(1):nth-last-child(2):focus-visible,
            .grid > :nth-child(2):last-child:focus-visible {
                outline-offset: -2px;
            }

            .round:focus-visible,
            .knob:focus-visible {
                outline: 2px solid var(--primary-color);
                outline-offset: 1px;
            }

            @media (hover: hover) {
                button.picture:hover::after {
                    content: "";
                    position: absolute;
                    inset: 0;
                    border-radius: 8px;
                    box-shadow: inset 0 0 0 2px var(--quiet);
                }

                .track:hover .rail {
                    background: color-mix(in srgb, var(--quiet) 40%, transparent);
                }

                .round:hover {
                    color: var(--primary-text-color);
                    background: color-mix(in srgb, var(--quiet) 12%, transparent);
                }

                .corner:hover,
                .cover:hover + .corner {
                    color: var(--primary-text-color);
                    background: color-mix(in srgb, var(--quiet) 12%, var(--card-background-color, #fff));
                }
            }
        `
];
__decorateClass([
  n4({ attribute: false })
], RoadCamerasCard.prototype, "hass", 2);
__decorateClass([
  n4({ attribute: false })
], RoadCamerasCard.prototype, "layout", 2);
__decorateClass([
  r5()
], RoadCamerasCard.prototype, "config", 2);
__decorateClass([
  r5()
], RoadCamerasCard.prototype, "enlarged", 2);
__decorateClass([
  r5()
], RoadCamerasCard.prototype, "at", 2);
__decorateClass([
  r5()
], RoadCamerasCard.prototype, "playing", 2);
__decorateClass([
  r5()
], RoadCamerasCard.prototype, "still", 2);
__decorateClass([
  r5()
], RoadCamerasCard.prototype, "now", 2);
if (!customElements.get("road-cameras-card")) {
  console.info(
    `%c  ROAD-CAMERAS-CARD 
%c  ${CARD_VERSION}    `,
    "color: orange; font-weight: bold; background: black",
    "color: white; font-weight: bold; background: dimgray"
  );
  const registry = window;
  registry.customCards = registry.customCards ?? [];
  registry.customCards.push({
    type: "road-cameras-card",
    name: translate(browserLanguage(), "cameras.name"),
    description: translate(browserLanguage(), "cameras.description"),
    documentationURL: "https://github.com/jesmak/digitraffic_live#road-cameras-card",
    preview: true
  });
  customElements.define("road-cameras-card", RoadCamerasCard);
}
export {
  RoadCamerasCard
};
