(() => {
  let keys = { ...DEFAULT_KEYS };
  chrome.storage.sync.get({ keys: DEFAULT_KEYS }, r => (keys = { ...DEFAULT_KEYS, ...r.keys }));
  chrome.storage.onChanged.addListener(c => {
    if (c.keys) keys = { ...DEFAULT_KEYS, ...c.keys.newValue };
  });

  let mouse = null;
  const down = new Set();   // 押している最中のキー
  const combo = new Set();  // 今回まとめて押されたキー
  let target = null;

  addEventListener("mousemove", e => (mouse = { x: e.clientX, y: e.clientY }), true);
  document.addEventListener("mouseleave", () => (mouse = null));

  const isTyping = el =>
    el instanceof Element &&
    (el.isContentEditable || el.closest('input, textarea, select, [role="textbox"]'));

  const hoveredPost = () =>
    mouse && document.elementFromPoint(mouse.x, mouse.y)?.closest('article[data-testid="tweet"]');

  const swallow = e => { e.preventDefault(); e.stopImmediatePropagation(); };
  const reset = () => { down.clear(); combo.clear(); target = null; };

  addEventListener("keydown", e => {
    if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
    if (!Object.values(keys).some(v => v.split("+").includes(e.code))) return;
    if (down.has(e.code)) return swallow(e); // 長押しの連打を無視
    const post = target || document.querySelector(CONFIRM) || copyItem() || hoveredPost();
    if (!post) return;
    swallow(e);
    target = post;
    down.add(e.code);
    combo.add(e.code);
  }, true);

  // 同時押しを判定するため、キーを離した時に実行する
  addEventListener("keyup", e => {
    if (!down.delete(e.code)) return;
    swallow(e);
    if (target) {
      const pressed = [...combo].sort().join("+");
      const action = Object.keys(keys).find(a => keys[a].split("+").sort().join("+") === pressed);
      if (action) run(action, target);
      target = null;
    }
    combo.clear();
    // 残りのキーが離されるまでは再実行しない
  }, true);

  addEventListener("keypress", e => { if (down.has(e.code)) swallow(e); }, true);
  addEventListener("blur", reset);

  const CONFIRM = '[data-testid="retweetConfirm"], [data-testid="unretweetConfirm"]';
  // シェアメニュー内の「リンクをコピー」
  const copyItem = () =>
    [...document.querySelectorAll('[role="menuitem"]')].find(el => /copy link|リンクをコピー/i.test(el.textContent));
  const click = (root, selector) => root.querySelector(selector)?.click();

  function waitFor(selector) {
    let tries = 0;
    const timer = setInterval(() => {
      const el = document.querySelector(selector);
      if (el) el.click();
      if (el || ++tries > 40) clearInterval(timer);
    }, 25);
  }

  function run(action, post) {
    if (!post.isConnected) return;
    const repostButton = '[data-testid="retweet"], [data-testid="unretweet"]';
    switch (action) {
      case "like": click(post, '[data-testid="like"], [data-testid="unlike"]'); break;
      case "reply": click(post, '[data-testid="reply"]'); break;
      case "bookmark": click(post, '[data-testid="bookmark"], [data-testid="removeBookmark"]'); break;
      case "share": {
        const copy = copyItem();
        if (copy) { copy.click(); break; }       // 2回目：リンクをコピー
        const menus = [...post.querySelectorAll('[role="group"] button[aria-haspopup="menu"]:not([data-testid="retweet"]):not([data-testid="unretweet"])')];
        (menus.find(b => /share|共有/i.test(b.getAttribute("aria-label"))) || menus.pop())?.click();
        break;
      }
      case "repost": {
        const confirm = document.querySelector(CONFIRM);
        if (confirm) confirm.click();          // 2回目：確定
        else click(post, repostButton);        // 1回目：確認メニューを開く
        break;
      }
      case "quote":
        if (!post.querySelector(repostButton)) return;
        click(post, repostButton);
        waitFor('[data-testid="Dropdown"] a[href="/compose/post"]');
        break;
    }
  }
})();
