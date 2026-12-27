// Deletes your posts, replies and reposts on X (Twitter) from the browser console.
// Speed: 50 per half hour, so about 100 per hour. Deleting can't be undone.
// Paste all of it into the console on your own profile; everything is set in the panel that appears.
// How to use it: https://aminnoura.github.io/delete-tweets-console/

(async () => {
  const BATCH = 50; // deletions per window
  const WINDOW_MIN = 30.5; // X seems to allow about 50 per half hour
  const MAX_TRIES = 5; // give up on a post after this many failed attempts
  // Text of the "Delete" menu entry. If yours is missing, add it or set X to English.
  const DELETE_WORDS = ['Delete', 'Löschen', 'حذف', 'Supprimer', 'Eliminar', 'Elimina', 'Excluir', 'Verwijderen', 'Sil'];

  const $ = (sel, root = document) => root.querySelector(sel);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  if (window.__wipeRunning) return console.log('Already open: use the panel at the bottom right.');
  // Only ever run on the profile of the account that is logged in.
  const me = $('a[data-testid="AppTabBar_Profile_Link"]')?.getAttribute('href')?.slice(1).toLowerCase();
  const onMyProfile = () => /^\/(\w+)(\/with_replies)?\/?$/.exec(location.pathname)?.[1].toLowerCase() === me;
  if (!me || !onMyProfile()) {
    return console.log(`%cOpen your own profile first${me ? `: https://x.com/${me}` : ' and log in'}. Then run the script again.`, 'font-weight:bold;color:red');
  }

  // ---- Settings -------------------------------------------------------------
  // Entered in the panel and remembered in this browser, so a reload doesn't lose them.
  const STORE = 'delete-tweets-settings';
  const settings = { keep: '', only: '', except: '', before: '', likes: '', reposts: true, replies: true };
  try {
    Object.assign(settings, JSON.parse(localStorage.getItem(STORE)));
  } catch {} // nothing saved, or storage blocked

  // Same letters, whatever keyboard they were typed on (Arabic/Persian ye and kaf, full-width letters, …).
  const plain = (text) => text.normalize('NFKC').toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\s+/g, ' ');
  /** "#berlin, old job" -> matches the hashtag or the words as a whole: "art" doesn't match "party". */
  const matcher = (list) => {
    const parts = list.split(/[,،\n]/).map((x) => plain(x).trim()).filter(Boolean).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (!parts.length) return null;
    const re = new RegExp(`(?<![\\p{L}\\p{M}\\p{N}_])(?:${parts.join('|')})(?![\\p{L}\\p{M}\\p{N}_])`, 'u');
    return (text) => re.test(plain(text));
  };

  /** Turn the settings into rules. Throws if a value can't be read: a typo must not delete more than intended. */
  const readRules = () => {
    const keep = new Set(settings.keep.split(/[\s,]+/).filter(Boolean).map((k) => {
      const id = /^(?:.*\/status\/)?(\d+)(?:[/?#].*)?$/.exec(k)?.[1];
      if (!id) throw new Error(`I can’t read this link: ${k}`);
      return id;
    }));
    const before = settings.before ? Date.parse(settings.before) : Infinity;
    if (Number.isNaN(before)) throw new Error('I can’t read the date.');
    const likes = settings.likes === '' ? 0 : Number(settings.likes);
    if (!(likes >= 0)) throw new Error('I can’t read the number of likes.');
    return { keep, before, likes, only: matcher(settings.only), except: matcher(settings.except) };
  };
  let rules;

  // ---- Panel ----------------------------------------------------------------
  window.__wipeRunning = true;
  let stopped = false;
  const panel = document.createElement('div');
  Object.assign(panel.style, {
    position: 'fixed', right: '16px', bottom: '16px', zIndex: 99999, width: '310px', maxHeight: '85vh', overflowY: 'auto', boxSizing: 'border-box', padding: '14px', borderRadius: '12px', direction: 'ltr',
    background: '#15202b', color: '#fff', font: '14px/1.45 system-ui, sans-serif', boxShadow: '0 4px 20px rgba(0,0,0,.4)',
  });
  // Typing in the panel must not trigger X's keyboard shortcuts.
  for (const type of ['keydown', 'keypress', 'keyup']) panel.addEventListener(type, (e) => e.stopPropagation());
  const status = document.createElement('div');
  const form = document.createElement('div');
  const list = document.createElement('div');
  Object.assign(list.style, { maxHeight: '35vh', overflowY: 'auto', marginTop: '8px' });
  const buttons = document.createElement('div');
  Object.assign(buttons.style, { display: 'flex', gap: '8px', marginTop: '10px' });
  panel.append(status, form, list, buttons);
  document.body.append(panel);
  const say = (text) => { status.textContent = text; };
  const report = (text) => { say(text); console.log(text); };
  const fields = {};
  const field = (key, label, type, hint = '') => {
    const row = document.createElement('label');
    const input = document.createElement('input');
    input.type = type;
    if (type === 'checkbox') {
      Object.assign(row.style, { display: 'flex', gap: '8px', marginTop: '8px', cursor: 'pointer' });
      input.checked = settings[key];
      row.append(input, label);
    } else {
      Object.assign(row.style, { display: 'block', marginTop: '8px' });
      Object.assign(input.style, {
        display: 'block', width: '100%', boxSizing: 'border-box', marginTop: '2px', padding: '6px 8px', font: 'inherit',
        color: '#fff', background: '#22303c', border: '1px solid #38444d', borderRadius: '6px', colorScheme: 'dark',
      });
      input.value = settings[key];
      input.placeholder = hint;
      if (type === 'text') input.dir = 'auto';
      row.append(label, input);
    }
    input.oninput = () => {
      settings[key] = type === 'checkbox' ? input.checked : input.value;
      // A half-typed date or number reads as empty, which would mean "no limit".
      input.dataset.bad = input.validity.badInput ? '1' : '';
      try {
        localStorage.setItem(STORE, JSON.stringify(settings));
      } catch {}
    };
    fields[key] = input;
    form.append(row);
  };
  field('only', 'Delete only tweets with these words or hashtags', 'text', '#berlin, old job');
  field('except', 'Keep tweets with these words or hashtags', 'text', '#family, thank you');
  field('keep', 'Keep these tweets (links)', 'text', 'https://x.com/you/status/123');
  field('before', 'Delete only tweets before this day', 'date');
  field('likes', 'Keep my tweets with at least this many likes', 'number', 'off');
  field('reposts', 'Also undo reposts', 'checkbox');
  field('replies', 'Also go through the Replies tab', 'checkbox');

  /** The previewed tweets; unticking one adds it to the tweets to keep. */
  const showList = (found) => {
    list.replaceChildren(
      ...found.map((p) => {
        const row = document.createElement('label');
        Object.assign(row.style, { display: 'flex', gap: '8px', padding: '5px 0', borderTop: '1px solid #38444d', cursor: 'pointer', fontSize: '13px' });
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.checked = true;
        box.onchange = () => {
          const others = fields.keep.value.split(/[\s,]+/).filter((k) => k && !new RegExp(`(^|/)${p.id}\\b`).test(k));
          fields.keep.value = (box.checked ? others : [...others, p.id]).join(', ');
          fields.keep.oninput();
        };
        const text = document.createElement('span');
        text.dir = 'auto';
        text.textContent = `${p.type === 'repost' ? 'Repost: ' : ''}${p.text.slice(0, 90) || '(no text)'} · ${p.date}`;
        row.append(box, text);
        return row;
      }),
    );
  };

  /** Show buttons and wait for a click; returns its label. */
  const ask = (labels) =>
    new Promise((resolve) => {
      buttons.replaceChildren(
        ...labels.map((label) => {
          const b = document.createElement('button');
          b.textContent = label;
          Object.assign(b.style, {
            flex: 1, padding: '8px', border: 0, borderRadius: '8px', cursor: 'pointer', font: 'inherit', fontWeight: 600,
            color: '#fff', background: label.startsWith('Delete') ? '#d93025' : '#38444d',
          });
          b.onclick = () => resolve(label);
          return b;
        }),
      );
    });
  const showStop = () => void ask(['Stop']).then(() => { stopped = true; });
  const active = () => {
    if (!stopped && !onMyProfile()) {
      stopped = true;
      console.log('You left your profile, so the script stopped.');
    }
    return !stopped;
  };

  // ---- Reading posts --------------------------------------------------------
  const read = (art) => {
    // Own text only, not that of a quoted post.
    const textEl = [...art.querySelectorAll('[data-testid="tweetText"]')].find((el) => !el.closest('[role="link"]'));
    // The post's own date links to it; other links may belong to a quoted post.
    const time = $('time', art);
    const link = time?.closest('a[href*="/status/"]');
    const id = /\/status\/(\d+)/.exec(link?.getAttribute('href') ?? '')?.[1];
    if (!id) return null; // an ad, or still loading
    const author = /^\/(\w+)\/status\//.exec(link.getAttribute('href'))?.[1].toLowerCase();
    const likes = $('[data-testid="like"], [data-testid="unlike"]', art)?.getAttribute('aria-label') ?? '';
    return {
      id,
      art,
      mine: author === me,
      reposted: !!$('[data-testid="unretweet"]', art),
      date: Date.parse(time.getAttribute('datetime')),
      likes: Number((/\d[\d.,\s]*/.exec(likes)?.[0] ?? '0').replace(/\D/g, '')),
      text: textEl?.textContent ?? '',
      cutOff: !!$('[data-testid="tweet-text-show-more-link"]', art),
    };
  };
  const wanted = (p) => {
    if (p.mine ? rules.likes && p.likes >= rules.likes : !p.reposted || !settings.reposts) return false;
    if (rules.keep.has(p.id) || (rules.before !== Infinity && !(p.date < rules.before))) return false;
    if (rules.only && !rules.only(p.text)) return false;
    // A long tweet is cut off in the list: a word to keep might be in the hidden part, so leave it.
    return !(rules.except && (p.cutOff || rules.except(p.text)));
  };
  const posts = () => [...document.querySelectorAll('article')].map(read).filter(Boolean);

  // ---- Deleting -------------------------------------------------------------
  const waitFor = async (find) => {
    for (let i = 0; i < 14; i++) {
      const el = find();
      if (el) return el;
      await sleep(300);
    }
    return null;
  };
  /** 'done', 'failed' (probably the limit) or 'skip' (no "Delete" in the menu). */
  const remove = async ({ id, art, mine }) => {
    if (!mine) {
      $('[data-testid="unretweet"]', art).click();
      const ok = await waitFor(() => $('[data-testid="unretweetConfirm"]'));
      ok?.click();
      await sleep(2000); // X shows it as undone at once and takes that back if the limit is reached
      return ok && !$('[data-testid="unretweet"]', art) ? 'done' : 'failed';
    }
    $('[data-testid="caret"]', art)?.click();
    await waitFor(() => $('[role="menuitem"]'));
    const del = [...document.querySelectorAll('[role="menuitem"]')].find((m) => DELETE_WORDS.some((w) => m.textContent.trim().startsWith(w)));
    if (!del) {
      (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await sleep(500);
      return 'skip';
    }
    del.click();
    const ok = await waitFor(() => $('[data-testid="confirmationSheetConfirm"]'));
    ok?.click();
    await sleep(1500);
    return ok && !posts().some((p) => p.id === id) ? 'done' : 'failed';
  };

  /** Scroll through the tab from the top; `visit` handles one post and may return false to end the pass. */
  const pass = async (seen, visit) => {
    window.scrollTo(0, 0);
    await sleep(1500);
    for (let idle = 0; idle <= 12 && active(); ) {
      const p = posts().find((x) => !seen.has(x.id) && wanted(x));
      if (p) {
        idle = 0;
        if ((await visit(p)) === false) return;
      } else {
        idle++;
        window.scrollBy(0, window.innerHeight * 2);
        await sleep(1800);
      }
    }
  };
  const openTab = async (replies) => {
    const there = () => /with_replies/.test(location.pathname) === replies;
    if (there()) return true;
    [...document.querySelectorAll('a[role="tab"]')].find((a) => a.getAttribute('href').toLowerCase() === `/${me}${replies ? '/with_replies' : ''}`)?.click();
    await sleep(3000);
    return there();
  };
  /** Run `work` on this tab, or on Posts and then Replies. */
  const onTabs = async (work) => {
    if (!settings.replies) return work();
    if (await openTab(false)) await work();
    if (!active()) return;
    if (await openTab(true)) await work();
    else console.log(`I couldn't open your replies. Please run the script again on https://x.com/${me}/with_replies`);
  };

  const preview = async () => {
    const found = new Map();
    await onTabs(() =>
      pass(found, (p) => {
        found.set(p.id, { id: p.id, type: p.mine ? 'post/reply' : 'repost', date: new Date(p.date).toLocaleDateString(), likes: p.likes, text: p.text, link: `https://x.com/i/status/${p.id}` });
        say(`Looking … ${found.size} found so far`);
      }),
    );
    console.table([...found.values()]);
    showList([...found.values()]);
    return found.size;
  };

  const wipe = async () => {
    const skip = new Set(); // finished, or nothing we can do
    const tries = new Map();
    let total = 0;
    let used = 0; // deletions in the current window
    let windowStart = Date.now();
    let limitHits = 0;

    const pause = async (reason) => {
      const until = Math.max(Date.now() + 60_000, windowStart + (WINDOW_MIN + limitHits * 5) * 60_000);
      console.log(`${reason} Continuing at ${new Date(until).toLocaleTimeString()}.`);
      while (active() && Date.now() < until) {
        say(`${total} deleted. ${reason} Continuing in ${Math.ceil((until - Date.now()) / 60_000)} min. Keep this tab open.`);
        await sleep(5000);
      }
      used = 0;
      windowStart = Date.now();
    };

    await onTabs(async () => {
      let progress = true;
      // Go through the tab until a whole pass finds nothing more.
      while (progress && active()) {
        progress = false;
        await pass(skip, async (p) => {
          progress = true;
          if (used >= BATCH) {
            await pause(`${BATCH} done.`);
            return false; // X may have reloaded the list meanwhile: start again from the top
          }
          const result = await remove(p);
          if (result === 'failed') {
            const n = (tries.get(p.id) ?? 0) + 1;
            tries.set(p.id, n);
            if (n >= MAX_TRIES) skip.add(p.id);
            limitHits++;
            await pause('X refused a deletion, the limit is probably reached.');
            return false;
          }
          skip.add(p.id);
          if (result === 'skip') return;
          limitHits = 0;
          used++;
          total++;
          say(`${total} deleted (${used}/${BATCH} in this batch)`);
          console.log(`Deleted ${p.id} (total ${total})`);
          await sleep(1500 + Math.random() * 1500);
        });
      }
    });
    return total;
  };

  // ---- Start ----------------------------------------------------------------
  try {
    let text = `@${me}: choose what to delete. Leave everything empty to delete all. This can’t be undone.`;
    for (;;) {
      say(text);
      form.style.display = '';
      const choice = await ask(['Preview', 'Delete', 'Close']);
      if (choice === 'Close') break;
      try {
        if (Object.values(fields).some((f) => f.dataset.bad)) throw new Error('Please complete the date or number.');
        rules = readRules();
      } catch (e) {
        text = `${e.message} Nothing was deleted.`;
        continue;
      }
      const summary = [
        settings.only.trim() && `only with: ${settings.only}`,
        settings.except.trim() && `except with: ${settings.except}`,
        rules.keep.size && `keeping ${rules.keep.size} chosen`,
        settings.before && `only before ${settings.before}`,
        rules.likes && `keeping my tweets with ${rules.likes}+ likes`,
        settings.reposts ? 'including reposts' : 'keeping reposts',
      ].filter(Boolean).join('\n');
      stopped = false;
      if (choice === 'Delete' && !confirm(`Delete the tweets of @${me}?\n\n${summary}\n\nThis can't be undone.`)) continue;
      form.style.display = 'none';
      list.replaceChildren();
      showStop();
      if (choice === 'Preview') {
        const n = await preview();
        text = `${n} would be deleted${stopped ? ' (stopped early)' : ''}. Untick the ones you want to keep. Nothing was deleted yet.`;
      } else {
        const n = await wipe();
        text = `${stopped ? 'Stopped' : 'Finished'}. ${n} deleted.`;
      }
      console.log(text);
    }
  } finally {
    panel.remove();
    window.__wipeRunning = false;
  }
})();
