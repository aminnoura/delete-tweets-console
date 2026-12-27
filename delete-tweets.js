// Deletes your posts, replies and reposts on X (Twitter) from the browser console.
// Speed: 50 per half hour, so about 100 per hour. Deleting can't be undone.
// How to use it: https://aminnoura.github.io/delete-tweets-console/

(async () => {
  // ---- Settings (all optional) ----------------------------------------------
  // Posts to keep: links or IDs, e.g. 'https://x.com/you/status/1234567890' or '1234567890'
  const KEEP = [
  ];
  const DELETE_BEFORE = ''; // only posts older than this day, e.g. '2024-01-31'; '' = no limit
  const KEEP_FROM_LIKES = 0; // keep your own posts with at least this many likes; 0 = off
  const DELETE_REPOSTS = true; // also undo reposts
  const INCLUDE_REPLIES = true; // continue on the Replies tab when the Posts tab is done
  // ---------------------------------------------------------------------------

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

  // A mistyped setting must not delete more than intended.
  const keep = new Set(KEEP.map((k) => /(\d+)\D*$/.exec(String(k).split('?')[0])?.[1]));
  const before = DELETE_BEFORE ? Date.parse(DELETE_BEFORE) : Infinity;
  if (keep.has(undefined) || Number.isNaN(before)) {
    return console.log('%cPlease check KEEP and DELETE_BEFORE: I can’t read one of the values. Nothing was deleted.', 'font-weight:bold;color:red');
  }

  // ---- Panel ----------------------------------------------------------------
  window.__wipeRunning = true;
  let stopped = false;
  const panel = document.createElement('div');
  Object.assign(panel.style, {
    position: 'fixed', right: '16px', bottom: '16px', zIndex: 99999, width: '290px', padding: '14px', borderRadius: '12px', direction: 'ltr',
    background: '#15202b', color: '#fff', font: '14px/1.45 system-ui, sans-serif', boxShadow: '0 4px 20px rgba(0,0,0,.4)',
  });
  const status = document.createElement('div');
  const buttons = document.createElement('div');
  Object.assign(buttons.style, { display: 'flex', gap: '8px', marginTop: '10px' });
  panel.append(status, buttons);
  document.body.append(panel);
  const say = (text) => { status.textContent = text; };
  const report = (text) => { say(text); console.log(text); };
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
      text: ($('[data-testid="tweetText"]', art)?.textContent ?? '').slice(0, 80),
    };
  };
  const wanted = (p) => {
    if (keep.has(p.id) || (before !== Infinity && !(p.date < before))) return false;
    return p.mine ? !(KEEP_FROM_LIKES && p.likes >= KEEP_FROM_LIKES) : p.reposted && DELETE_REPOSTS;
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
  /** Run `work` on this tab and, if wanted, on the Replies tab. */
  const onTabs = async (work) => {
    await work();
    if (!active() || !INCLUDE_REPLIES || /with_replies/.test(location.pathname)) return;
    const tab = $('a[role="tab"][href$="/with_replies"]');
    if (!tab) return report(`Please run it again on https://x.com/${me}/with_replies`);
    tab.click();
    await sleep(3000);
    if (/with_replies/.test(location.pathname)) await work();
  };

  const preview = async () => {
    const found = new Map();
    await onTabs(() =>
      pass(found, (p) => {
        found.set(p.id, { type: p.mine ? 'post/reply' : 'repost', date: new Date(p.date).toLocaleDateString(), likes: p.likes, text: p.text, link: `https://x.com/i/status/${p.id}` });
        say(`Looking … ${found.size} found so far`);
      }),
    );
    console.table([...found.values()]);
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
    const rules = [
      keep.size && `keeping ${keep.size} listed`,
      before !== Infinity && `only before ${DELETE_BEFORE}`,
      KEEP_FROM_LIKES && `keeping ${KEEP_FROM_LIKES}+ likes`,
      !DELETE_REPOSTS && 'keeping reposts',
      !INCLUDE_REPLIES && 'this tab only',
    ].filter(Boolean).join(', ');
    let text = `@${me}: ${rules || 'deletes everything'}. This can’t be undone.`;
    for (;;) {
      say(text);
      const choice = await ask(['Preview', 'Delete', 'Close']);
      if (choice === 'Close') break;
      stopped = false;
      if (choice === 'Delete' && !confirm(`Delete the posts of @${me} (${rules || 'everything'})?\n\nThis can't be undone.`)) continue;
      showStop();
      if (choice === 'Preview') {
        const n = await preview();
        text = `${n} would be deleted${stopped ? ' (stopped early)' : ''}. The list is in the console. Nothing was deleted yet.`;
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
