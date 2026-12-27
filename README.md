# Delete your tweets from the browser console

A small script that deletes your posts, replies and reposts on X (Twitter). It runs in your own browser: no app, no API key, no password to hand over.

**It deletes about 100 tweets per hour**: 50 in one go, then a pause of about 25 minutes, and so on until nothing is left. X seems to refuse more than about 50 deletions per half hour.

> **Deleting can't be undone.** Download your archive first: X → Settings → Your account → *Download an archive of your data*. X can take a day or more to prepare it.

## How to use it

1. On a computer, log in to X and open your own profile: `https://x.com/<your name>`
2. Open the console: press `F12` (Mac: `Cmd`+`Option`+`J` in Chrome) and choose **Console**.
3. Open [delete-tweets.js](delete-tweets.js), copy all of it, paste it into the console and press `Enter`.
4. A small panel appears at the bottom right:
   - **Preview** lists in the console what would be deleted, without deleting anything.
   - **Delete** asks once more and then starts.
   - **Stop** ends it at any time.
5. Leave the tab open and the computer awake. The script goes on to your replies by itself.

## Settings

All optional, at the top of the script. Change them before you paste it.

| Setting | What it does |
|---|---|
| `KEEP` | Posts to keep, as links or IDs: `['https://x.com/you/status/123', '456']` |
| `DELETE_BEFORE` | Only delete posts older than this day: `'2024-01-31'` |
| `KEEP_FROM_LIKES` | Keep your own posts with at least this many likes: `100` |
| `DELETE_REPOSTS` | `false` leaves your reposts alone |
| `INCLUDE_REPLIES` | `false` stays on the tab you are on |

For reposts, X shows the date of the original post, so `DELETE_BEFORE` goes by that date.

## Good to know

- It only runs on the profile of the account you're logged in to, and stops if you leave it.
- Your browser may ask you to type "allow pasting" first. That warning is there for a good reason: only paste code you have read or trust.
- If it finds nothing to delete, set X to English. The script recognises the word "Delete" in a few languages only.
- X shows only part of the posts of large accounts. If your profile still counts posts at the end, reload and run it again later.
- X can change its website at any time, and the script may stop working then.
- X's rules restrict automated use of the website, so your account could be limited. Use it at your own risk.

Not affiliated with X.
