const NAMES = { like: "いいね", reply: "リプ", repost: "リポスト", share: "シェア", bookmark: "ブクマ", quote: "引用リポスト" };
// X公式のショートカットがあるキー
const OFFICIAL = { J: "次のポスト", K: "前のポスト", L: "いいね", R: "リプ", T: "リポスト", S: "シェア",
  B: "ブクマ", U: "ミュート", X: "ブロック", N: "新規ポスト", O: "画像を開く", M: "動画のミュート等",
  I: "DM", G: "画面移動", "/": "検索", ".": "新着を読み込む", Space: "スクロール", Enter: "ポストを開く" };

// キー表示名（記号キーなど）
const SPECIAL = { Backspace: "BS", Delete: "Del", Space: "Space", Enter: "Enter", Slash: "/", Period: ".",
  Comma: ",", Semicolon: ";", Quote: "'", Backquote: "`", Minus: "-", Equal: "=", BracketLeft: "[",
  BracketRight: "]", Backslash: "\\", IntlYen: "¥", IntlRo: "_", ArrowUp: "↑", ArrowDown: "↓",
  ArrowLeft: "←", ArrowRight: "→", NumpadAdd: "Num+", NumpadEnter: "NumEnter" };
// 割り当てに使えないキー
const BLOCKED = /^(Escape|Tab|CapsLock|ContextMenu|Shift|Control|Alt|Meta|OS)/;
const msg = document.getElementById("msg");
const rows = document.getElementById("rows");
let keys = { ...DEFAULT_KEYS };
let editing = null;
const down = new Set(), combo = new Set();

const label = v => v.split("+").map(c => SPECIAL[c] || c.replace(/^Key|^Digit/, "").replace(/^Numpad/, "Num")).join(" + ");
const norm = v => v.split("+").sort().join("+");

function render() {
  rows.replaceChildren(...Object.keys(NAMES).map(action => {
    const row = document.createElement("label");
    const button = document.createElement("button");
    button.textContent = editing === action ? "入力待ち…" : label(keys[action]);
    button.onclick = () => { editing = action; down.clear(); combo.clear(); render(); };
    row.append(NAMES[action], button);
    const hits = label(keys[action]).split(" + ").filter(k => OFFICIAL[k]);
    if (hits.length) {
      const note = document.createElement("small");
      note.textContent = "公式と被り：" + hits.map(k => `${k}（${OFFICIAL[k]}）`).join("、");
      const wrap = document.createElement("div");
      wrap.append(row, note);
      return wrap;
    }
    return row;
  }));
}

function save(text) {
  chrome.storage.sync.set({ keys });
  msg.textContent = text;
  editing = null;
  render();
}

addEventListener("keydown", e => {
  if (!editing) return;
  e.preventDefault();
  if (e.code === "Escape") { editing = null; return render(); }
  if (!e.code || BLOCKED.test(e.code)) return;
  down.add(e.code);
  combo.add(e.code);
});

addEventListener("keyup", e => {
  if (!editing || !down.delete(e.code) || down.size) return;
  e.preventDefault();
  const value = [...combo].join("+");
  combo.clear();
  const used = Object.keys(keys).find(a => a !== editing && norm(keys[a]) === norm(value));
  if (used) { msg.textContent = `そのキーは「${NAMES[used]}」で使用中。別のキーを入力してね。`; return; }
  keys[editing] = value;
  save("");
});

document.getElementById("reset").onclick = () => { keys = { ...DEFAULT_KEYS }; save(""); };
chrome.storage.sync.get({ keys: DEFAULT_KEYS }, r => { keys = { ...DEFAULT_KEYS, ...r.keys }; render(); });
