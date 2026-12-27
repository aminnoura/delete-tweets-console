// Deletes your posts, replies and reposts on X (Twitter) from the browser console.
// Speed: 50 per half hour, so about 100 per hour. Deleting can't be undone.
// How to use it: see README.md.

(async () => {
  // ---- Settings -------------------------------------------------------------
  // IDs of posts to keep: the number at the end of the post's address,
  // https://x.com/<you>/status/1234567890  ->  '1234567890'
  const KEEP = new Set([
    // '1234567890',
  ]);
  const BATCH = 50; // deletions per batch
  const WAIT_MIN = 25; // minutes between batches; one batch plus the wait is about half an hour
  // ---------------------------------------------------------------------------

  // Text of the "Delete" menu entry. If yours is missing, add it or set X to English.
  const DELETE_WORDS = ['Delete', 'Löschen', 'حذف', 'Supprimer', 'Eliminar', 'Elimina', 'Excluir', 'Verwijderen', 'Sil'];
  const MAX_TRIES = 5; // give up on a post after this many failed attempts

  const log = (text, color = '#1d9bf0') => console.log(`%c${text}`, `font-weight:bold;color:${color}`);

  // Only ever run on the profile of the account that is logged in.
  const me = document.querySelector('a[data-testid="AppTabBar_Profile_Link"]')?.getAttribute('href')?.slice(1).toLowerCase();
  const here = /^\/([A-Za-z0-9_]+)(\/with_replies)?\/?$/.exec(location.pathname)?.[1].toLowerCase();
  if (!me || here !== me) {
    log(`Open your own profile first${me ? `: https://x.com/${me}` : ' and log in'}. Then run the script again.`, 'red');
    return;
  }
  if (!confirm(`Delete ALL posts, replies and reposts of @${me} on this tab, except ${KEEP.size} listed in KEEP?\n\nThis can't be undone.`)) {
    log('Cancelled. Nothing was deleted.');
    return;
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  window.__stopWipe = false;
  const skip = new Set(); // finished, or nothing we can do
  const tries = new Map();
  let total = 0;

  const retryLater = (id) => {
    const n = (tries.get(id) ?? 0) + 1;
    tries.set(id, n);
    if (n >= MAX_TRIES) skip.add(id);
  };

  const articles = () => [...document.querySelectorAll('article')];
  const postId = (art) => {
    // The post's own date links to it; other links may belong to a quoted post.
    const link = art.querySelector('time')?.closest('a[href*="/status/"]') ?? art.querySelector('a[href*="/status/"]');
    return /\/status\/(\d+)/.exec(link?.getAttribute('href') ?? '')?.[1] ?? null;
  };
  const onPage = (id) => articles().some((a) => postId(a) === id);

  const waitFor = async (find) => {
    for (let i = 0; i < 14; i++) {
      const el = find();
      if (el) return el;
      await sleep(300);
    }
    return null;
  };
  const closeMenu = async () => {
    (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await sleep(500);
  };

  /** 'done', 'failed' (probably the limit) or 'skip' (not ours to delete). */
  const remove = async (art, id) => {
    const more = art.querySelector('[data-testid="caret"]');
    if (more) {
      more.click();
      await waitFor(() => document.querySelector('[role="menuitem"]'));
      const del = [...document.querySelectorAll('[role="menuitem"]')].find((m) => DELETE_WORDS.some((w) => m.textContent.trim().startsWith(w)));
      if (del) {
        del.click();
        const ok = await waitFor(() => document.querySelector('[data-testid="confirmationSheetConfirm"]'));
        ok?.click();
        await sleep(1500);
        return ok && !onPage(id) ? 'done' : 'failed';
      }
      await closeMenu();
    }
    // No "Delete": someone else's post. Take back our repost, if it is one.
    const undo = art.querySelector('[data-testid="unretweet"]');
    if (!undo) return 'skip';
    undo.click();
    const ok = await waitFor(() => document.querySelector('[data-testid="unretweetConfirm"]'));
    ok?.click();
    await sleep(2000); // X shows it as undone at once and takes that back if the limit is reached
    return ok && !art.querySelector('[data-testid="unretweet"]') ? 'done' : 'failed';
  };

  /** 'full' (batch finished), 'limit' (X refused a deletion) or 'empty' (nothing left on this tab). */
  const runBatch = async () => {
    let count = 0;
    let idle = 0;
    window.scrollTo(0, 0);
    await sleep(1500);
    while (!window.__stopWipe && count < BATCH) {
      const art = articles().find((a) => {
        const id = postId(a);
        return id && !KEEP.has(id) && !skip.has(id);
      });
      if (!art) {
        if (++idle > 12) return count ? 'full' : 'empty';
        window.scrollBy(0, window.innerHeight * 2);
        await sleep(1800);
        continue;
      }
      idle = 0;
      const id = postId(art);
      const result = await remove(art, id);
      if (result === 'failed') {
        retryLater(id);
        return 'limit';
      }
      skip.add(id);
      if (result === 'done') {
        count++;
        total++;
        console.log(`Deleted ${id} (batch ${count}/${BATCH}, total ${total})`);
        await sleep(1500 + Math.random() * 1500);
      }
    }
    return 'full';
  };

  log('Started: about 100 deletions per hour. To stop, reload the page or type  __stopWipe = true');
  let limitHits = 0;
  while (!window.__stopWipe) {
    const result = await runBatch();
    if (window.__stopWipe) break;
    if (result === 'empty') {
      log(`Nothing left on this tab. Deleted: ${total}. Now run it on your Replies tab: https://x.com/${me}/with_replies`, 'green');
      return;
    }
    limitHits = result === 'limit' ? limitHits + 1 : 0;
    const minutes = WAIT_MIN + limitHits * 5;
    const until = Date.now() + minutes * 60_000;
    log(`${result === 'limit' ? 'X refused a deletion, the limit is probably reached.' : 'Batch finished.'} Continuing at ${new Date(until).toLocaleTimeString()}. Keep this tab open.`);
    while (!window.__stopWipe && Date.now() < until) await sleep(5000);
  }
  log(`Stopped. Deleted: ${total}.`);
})();
