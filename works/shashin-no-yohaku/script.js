// 「写真の余白」の演出。共通処理は ../../common/horror.js の HorrorFX を使う。
//
// 本文の <p> に data-scene="名前" があると、その段落が画面の中央に来たとき scenes[名前] が走る。
// class="note-hand"（手帳）は一文字ずつ書かれ、data-after-scene があれば書き終えたあとに走る。
//
// この作品の約束事：「右」の音は、右の耳から聞こえる。怖がらせ方は、静かに、さりげなく。

// 素材は、このスクリプトのある場所を基準にする（「へりの者」のページからも同じ素材を使う）
const A = new URL("assets/", document.currentScript.src).href;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);
const S = (name, opts) => HorrorFX.playSample(name, opts);

// 本文を読む邪魔にならないように、画面にかぶる演出はどれも約3秒で消えはじめる
const HOLD = 3000;

const BGM = {
  album: ["bgm-album.mp3", 0.16],
  still: ["bgm-still.mp3", 0.2],
  showa: ["bgm-showa.mp3", 0.2],
  heisei: ["bgm-heisei.mp3", 0.17],
  lullaby: ["bgm-lullaby.mp3", 0.17],
};

HorrorFX.registerSFX("gate", A + "sfx-shutter.mp3");
["shutter", "clicks", "bulb", "page", "ice", "breath-sharp", "inhale", "child-cry", "pen", "dial", "step-zori", "rin"].forEach((n) =>
  HorrorFX.loadSample(n, A + "sfx-" + n + ".mp3")
);

function el(cls, html) {
  const d = document.createElement("div");
  d.className = cls;
  if (html) d.innerHTML = html;
  document.body.appendChild(d);
  return d;
}
const img = (name) => A + name + (name === "zori" || name === "child" ? ".png" : ".jpg");

/* ---------------- 写真（印画紙） ---------------- */
const Photo = {
  box: null,
  dim: null,
  timer: null,
  ensure() {
    if (this.box) return;
    this.dim = el("sy-dim");
    this.box = el("sy-photo", '<div class="sy-photo__frame"></div>');
    this.frame = this.box.firstChild;
  },
  make(name, opacity = 1) {
    const i = document.createElement("img");
    i.src = img("photo-" + name);
    i.alt = "";
    i.style.opacity = opacity;
    return i;
  },
  show(name, { dim = true } = {}) {
    this.ensure();
    clearTimeout(this.timer);
    this.frame.innerHTML = "";
    this.box.classList.remove("is-undeveloped");
    this.frame.appendChild(this.make(name));
    S("page", { volume: 0.35, wet: 0.2 });
    void this.box.offsetWidth;
    this.box.classList.add("is-on");
    this.dim.classList.toggle("is-on", dim);
    this.timer = setTimeout(() => this.hide(), HOLD);
  },
  // 次の写真へ。ms をかけて重ねて切り替える
  swap(name, ms = 1200) {
    this.ensure();
    const next = this.make(name, 0);
    next.style.setProperty("--sw", ms + "ms");
    this.frame.appendChild(next);
    void next.offsetWidth;
    next.style.opacity = 1;
  },
  zoom(x, y, scale, ms) {
    const i = this.frame.lastChild;
    if (!i) return;
    i.style.setProperty("--zx", x + "%");
    i.style.setProperty("--zy", y + "%");
    i.style.setProperty("--zt", ms + "ms");
    i.style.transform = "scale(" + scale + ")";
  },
  // 印画紙に、像がじわじわ浮かび上がる
  develop(name, { ms = 2200 } = {}) {
    this.show(name);
    const i = this.frame.firstChild;
    this.box.classList.add("is-undeveloped");
    i.style.setProperty("--dt", ms + "ms");
    void i.offsetWidth;
    setTimeout(() => this.box.classList.remove("is-undeveloped"), 200);
  },
  hide() {
    if (!this.box) return;
    clearTimeout(this.timer);
    this.box.classList.remove("is-on");
    this.dim.classList.remove("is-on");
  },
};

/* ---------------- ピントガラス（逆さまの像） ---------------- */
const Finder = {
  box: null,
  timer: null,
  show(name) {
    if (!this.box) {
      this.box = el("sy-finder", '<div class="sy-finder__glass"></div>');
      this.glass = this.box.firstChild;
    }
    clearTimeout(this.timer);
    this.glass.innerHTML = '<img src="' + img("photo-" + name) + '" alt="">';
    void this.box.offsetWidth;
    this.box.classList.add("is-on");
    this.timer = setTimeout(() => this.hide(), HOLD);
  },
  swap(name, ms = 1000) {
    if (!this.box || !this.box.classList.contains("is-on")) return this.show(name);
    const i = document.createElement("img");
    i.src = img("photo-" + name);
    i.alt = "";
    i.style.opacity = 0;
    i.style.setProperty("--sw", ms + "ms");
    this.glass.appendChild(i);
    void i.offsetWidth;
    i.style.opacity = 1;
  },
  hide() {
    if (!this.box) return;
    clearTimeout(this.timer);
    this.box.classList.remove("is-on");
  },
};

/* ---------------- 窓（光ると、向こうが一瞬だけ動く） ---------------- */
const Win = {
  box: null,
  timer: null,
  light(name = "aki") {
    if (!this.box) {
      this.box = el("sy-window", '<div class="sy-window__pane"><img alt=""><div class="sy-window__light"></div></div>');
      this.pic = this.box.querySelector("img");
    }
    clearTimeout(this.timer);
    this.pic.src = img("photo-" + name);
    this.box.classList.add("is-on");
    setTimeout(() => {
      this.box.classList.remove("is-lit");
      void this.box.offsetWidth;
      this.box.classList.add("is-lit");
      S("bulb", { volume: 0.18, wet: 0.7 });
    }, 600);
    this.timer = setTimeout(() => this.box.classList.remove("is-on"), HOLD);
  },
};

/* ---------------- 右の余白に立つもの ---------------- */
let ghostEl = null;
let ghostTimer = null;
function ghost({ opacity = 0.24 } = {}) {
  if (!ghostEl) ghostEl = el("sy-ghost");
  clearTimeout(ghostTimer);
  ghostEl.style.setProperty("--go", opacity);
  void ghostEl.offsetWidth;
  ghostEl.classList.add("is-on");
  ghostTimer = setTimeout(() => ghostEl.classList.remove("is-on"), HOLD);
}

let zoriEl = null;
function zori() {
  if (!zoriEl) {
    zoriEl = document.createElement("img");
    zoriEl.className = "sy-zori";
    zoriEl.src = img("zori");
    zoriEl.alt = "";
    document.body.appendChild(zoriEl);
  }
  void zoriEl.offsetWidth;
  zoriEl.classList.add("is-on");
  setTimeout(() => zoriEl.classList.remove("is-on"), HOLD);
}

// 本文が左へ寄って、右にひとりぶんの余白ができる
function aside() {
  document.body.classList.add("sy-aside");
  setTimeout(() => document.body.classList.remove("sy-aside"), HOLD);
}

function shutter({ volume = 0.7, flash = true } = {}) {
  S("shutter", { volume, wet: 0.2 });
  if (flash) HorrorFX.flash({ color: "#fff8e8", duration: 200 });
}

function whiteout(ms = 700) {
  const w = document.querySelector(".sy-white") || el("sy-white");
  void w.offsetWidth;
  w.classList.add("is-on");
  return sleep(ms).then(() => w.classList.remove("is-on"));
}

// 指を一本ずつ折る：小さな音が、五つ
function fingers() {
  for (let i = 0; i < 5; i++) S("pen", { volume: 0.3, offset: 3.6 + i * 1.3, duration: 0.09, pan: 0.7, wet: 0.2, delay: 600 + i * 760 });
}

// 泣き出す前の、小さく息を吸う音（右の耳）
function inhaleRight(volume = 0.55) {
  S("inhale", { volume, pan: 0.92, wet: 0.2, rate: 1.18 });
}

function quiet(ms = 2800, visual = false) {
  HorrorFX.silence({ duration: ms, visual, restoreMs: 2400 });
}

/* ---------------- 場面 ---------------- */
const scenes = {
  /* ===== ひとりぶん ===== */
  "a-open"() {
    S("rin", { volume: 0.35, wet: 0.5 });
  },
  "a-tea"() {
    S("ice", { volume: 0.45, wet: 0.2, pan: -0.3 });
  },
  "a-photos"() {
    Photo.show("aki");
  },
  "a-aside"() {
    aside();
  },
  "a-faint"() {
    Photo.show("aki");
    setTimeout(() => Photo.swap("faint", 1400), 700);
  },
  "a-mole"() {
    quiet(3200);
  },
  "a-notebook"() {
    S("page", { volume: 0.5, wet: 0.3 });
  },
  "a-gone"() {
    HorrorFX.heartbeat({ duration: 2600, bpm: 62, volume: 0.22 });
  },
  "a-thatchild"() {
    quiet(3600, true);
    ghost({ opacity: 0.18 });
  },
  "a-funeral"() {
    Photo.show("full");
  },
  "a-squeeze"() {
    S("clicks", { volume: 0.45, duration: 2.6, wet: 0.3 });
  },
  "a-count"() {
    for (let i = 0; i < 9; i++) S("pen", { volume: 0.22, offset: 2 + i, duration: 0.07, wet: 0.2, pan: -0.6 + i * 0.15, delay: i * 420 });
  },
  "a-missing"() {
    Photo.show("full");
    quiet(4200, true);
    setTimeout(() => Photo.swap("aki", 1200), 900);
  },
  "a-phone"() {
    S("dial", { volume: 0.32, offset: 0.4, duration: 6, wet: 0.3 });
  },
  "a-notalone"() {
    ghost({ opacity: 0.22 });
    HorrorFX.heartbeat({ duration: 3200, bpm: 70, volume: 0.24 });
  },
  "a-again"() {
    S("clicks", { volume: 0.45, duration: 2.4, wet: 0.3 });
  },
  "a-hold"() {
    aside();
    S("step-zori", { volume: 0.18, offset: 2, duration: 0.8, pan: 0.9, wet: 0.5, delay: 2600 });
  },
  async "a-inhale"() {
    quiet(5200);
    await sleep(900);
    inhaleRight(0.65);
    ghost({ opacity: 0.28 });
    await sleep(2300);
    shutter({ volume: 0.8 });
  },
  "a-waited"() {
    zori();
    ghost({ opacity: 0.16 });
  },

  /* ===== へり ===== */
  "h-window"() {
    Win.light("aki");
  },
  "h-zori"() {
    zori();
  },
  "h-notyet"() {
    S("child-cry", { volume: 0.12, offset: 0.4, duration: 2.4, pan: 0.85, wet: 0.5, lowpass: 3200 });
    ghost({ opacity: 0.16 });
  },
  "h-years"() {
    quiet(3800);
  },

  /* ===== 昭和二十一年 ===== */
  "s-studio"() {
    S("clicks", { volume: 0.4, duration: 3, wet: 0.3 });
  },
  "s-left"() {
    Photo.show("aki");
  },
  "s-words"() {
    quiet(3000);
  },
  "s-crying"() {
    S("child-cry", { volume: 0.16, offset: 0.4, duration: 2.6, pan: 0.4, wet: 0.4 });
    fingers();
  },
  "s-finder"() {
    S("page", { volume: 0.3 });
    Finder.show("aki");
  },
  "s-closer"() {
    Finder.show("aki");
    setTimeout(() => Finder.swap("full", 1200), 800);
  },
  "s-closed"() {
    Finder.swap("full", 1600);
  },
  "s-shutter"() {
    Finder.hide();
    shutter({ volume: 0.85 });
    quiet(3600);
  },
  "s-only"() {
    Photo.show("full");
    quiet(3000);
  },
  "s-where"() {
    S("child-cry", { volume: 0.14, offset: 1.2, duration: 3, pan: 0.8, wet: 0.5, lowpass: 3600 });
  },
  "s-outside"() {
    quiet(3600, true);
    HorrorFX.heartbeat({ duration: 3000, bpm: 56, volume: 0.24 });
  },
  "s-stand"() {
    Finder.show("aki");
    setTimeout(() => Finder.swap("child", 1400), 700);
  },
  "s-fingers"() {
    fingers();
  },
  "s-fifty"() {
    HorrorFX.heartbeat({ duration: 4200, bpm: 50, volume: 0.22 });
  },

  /* ===== 平成八年 ===== */
  "y-confess"() {
    quiet(3600, true);
  },
  "y-finder"() {
    Finder.show("child");
    fingers();
  },
  "y-push"() {
    Finder.show("child");
    setTimeout(() => Finder.swap("full", 1100), 1200);
  },
  "y-shutter"() {
    Finder.hide();
    shutter({ volume: 1 });
    HorrorFX.haptic(120);
    quiet(3800);
  },
  "y-enter"() {
    Finder.show("child");
    setTimeout(() => {
      Finder.swap("full", 1500);
      S("breath-sharp", { volume: 0.3, offset: 0.2, duration: 2.6, pan: 0.6, wet: 0.4 });
    }, 700);
  },
  "y-nomole"() {
    HorrorFX.heartbeat({ duration: 3200, bpm: 64, volume: 0.22 });
  },
  "y-fingers"() {
    fingers();
  },
  "y-develop"() {
    S("page", { volume: 0.3 });
    Photo.develop("full");
  },
  "y-there"() {
    Photo.show("edge");
    quiet(3000);
  },
  "y-edge"() {
    Photo.show("edge");
    setTimeout(() => Photo.zoom(96, 96, 3.2, 2000), 500);
  },
  "y-me"() {
    quiet(4200, true);
  },

  /* ===== へり（つづき） ===== */
  "e-way"() {
    quiet(2800);
  },
  "e-closer"() {
    S("clicks", { volume: 0.4, duration: 2.2, wet: 0.3 });
  },
  async "e-shutter"() {
    shutter({ volume: 1, flash: false });
    await whiteout(500);
  },
  "e-waiting"() {
    ghost({ opacity: 0.26 });
  },
  "e-smell"() {
    S("rin", { volume: 0.22, wet: 0.8 });
    S("ice", { volume: 0.18, wet: 0.7, pan: -0.4, delay: 1800 });
  },
  "e-seat"() {
    aside();
    quiet(2600);
  },
  "e-funeral"() {
    Win.light("full");
    S("rin", { volume: 0.3, wet: 0.7, delay: 1600 });
  },
  async "e-flash"() {
    Win.light("full");
    await sleep(800);
    HorrorFX.flash({ color: "#ffffff", duration: 260 });
  },
  "e-thrown"() {
    S("step-zori", { volume: 0.6, offset: 4, duration: 0.5, rate: 0.55, wet: 0.5 });
    HorrorFX.shake(document.body, { duration: 320, sound: false });
  },
  "e-suck"() {
    document.body.classList.add("sy-pull");
    S("breath-sharp", { volume: 0.55, offset: 0, duration: 3.4, rate: 0.7, pan: 0.7, wet: 0.7 });
    HorrorFX.heartbeat({ duration: 3600, bpm: 96, volume: 0.3 });
    setTimeout(() => document.body.classList.remove("sy-pull"), HOLD);
  },
  async "e-taken"() {
    document.body.classList.remove("sy-pull");
    HorrorFX.silence({ duration: 4200, visual: false, restoreMs: 3000 });
    await whiteout(900);
  },

  /* ===== 内側にて ===== */
  "i-write"() {
    S("pen", { volume: 0.4, offset: 1, duration: 3.5, wet: 0.2 });
  },
  "i-forgot"() {
    quiet(3200, true);
  },
  "i-step"() {
    S("step-zori", { volume: 0.4, offset: 2, duration: 0.8, pan: 0.85, wet: 0.35, delay: 900 });
    setTimeout(() => zori(), 900);
  },
  "i-hand"() {
    quiet(4200);
    ghost({ opacity: 0.24 });
  },
  "i-photo"() {
    Photo.show("faint");
  },
  "i-next"() {
    aside();
  },
  "i-last"() {
    Win.light("child");
    S("rin", { volume: 0.25, wet: 0.8, delay: 3000 });
  },
};

/* ---------------- 起動 ---------------- */
function startAudio() {
  const spec = BGM[document.body.dataset.bgm];
  if (spec) HorrorFX.playBGM(A + spec[0], { volume: spec[1] });
  if (document.body.dataset.clock) HorrorFX.playAmbience("clock", A + "amb-clock.mp3", { volume: 0.09, fadeMs: 3000 });
}

// 手帳：鉛筆の音とともに、一文字ずつ
async function writeNote(p) {
  const len = (p.getAttribute("aria-label") || p.textContent).length;
  S("pen", { volume: 0.4, offset: rand(0, 10), duration: Math.min(16, len * 0.11 + 1), pan: -0.1, wet: 0.15 });
  await HorrorFX.slowReveal(p, { base: 85, punct: 380, jitter: 0.6 });
  const fn = scenes[p.dataset.afterScene];
  if (fn) fn(p);
}

document.addEventListener("DOMContentLoaded", () => {
  const body = document.body;

  if (body.dataset.entryGate === "true") {
    const gate = HorrorFX.initEntryGate({
      warning: "⚠ 閲覧注意",
      title: body.dataset.gateTitle,
      note: "静かな物語です。突然の光と音があります。ヘッドホンでの閲覧をおすすめします。",
      sound: "gate",
      maxWait: 1600,
      onEnter: () => {
        HorrorFX.flash({ color: "#fff8e8", duration: 320 });
        HorrorFX.scanlines(false);
        startAudio();
      },
    });
    gate.classList.add("sy-gate");
    gate.insertAdjacentHTML("afterbegin", '<div class="sy-gate__print"><img src="' + img("photo-" + body.dataset.gatePhoto) + '" alt="右端がひとりぶん空いた、古い家族写真"></div>');
  } else {
    // ゲートのないページでは、このページ自身での最初の操作（スクロール含む）で音を始める
    let started = false;
    const events = ["pointerdown", "keydown", "touchstart", "wheel", "scroll"];
    const once = () => {
      if (started) return;
      started = true;
      startAudio();
      events.forEach((t) => document.removeEventListener(t, once));
    };
    events.forEach((t) => document.addEventListener(t, once, { passive: true }));
  }

  HorrorFX.autoReveal();

  const run = (p) => {
    const name = p.dataset.scene;
    if (!name) return;
    if (scenes[name]) scenes[name](p);
    else console.warn("scene not found:", name);
  };

  document.querySelectorAll(".note-hand").forEach((p) => {
    HorrorFX.prepareSlowText(p);
    HorrorFX.onScrollTrigger(p, () => {
      run(p);
      writeNote(p);
    });
  });
  document.querySelectorAll(".slow-reveal:not(.note-hand)").forEach((p) => {
    HorrorFX.prepareSlowText(p);
    HorrorFX.onScrollTrigger(p, () => {
      run(p);
      HorrorFX.slowReveal(p, { base: 120, punct: 520, jitter: 0.4 });
    });
  });
  document.querySelectorAll(".scene-trigger:not(.slow-reveal):not(.note-hand)").forEach((p) => {
    HorrorFX.onScrollTrigger(p, () => run(p));
  });

  // シャッターを切る：押すたびに、右の余白に立つものが、少しずつはっきりする
  const button = document.getElementById("shutter-button");
  if (button) {
    let n = 0;
    button.addEventListener("click", async () => {
      n++;
      shutter({ volume: 0.8 });
      await sleep(500);
      Photo.show(n === 1 ? "aki" : n < 4 ? "faint" : "child");
      if (n >= 3) setTimeout(() => inhaleRight(0.4), 1600);
    });
  }
});
