# Delete your tweets from the browser console

A small script that deletes your posts, replies and reposts on X (Twitter). It runs in your own browser: no app, no API key, no password to hand over.

**It deletes about 100 tweets per hour**: 50 in one go, then a pause of about 25 minutes, and so on until nothing is left. X seems to refuse more than about 50 deletions per half hour.

> **Deleting can't be undone.** Download your archive first: X → Settings → Your account → *Download an archive of your data*. X can take a day or more to prepare it.

## How to use it

1. On a computer, log in to X and open your own profile: `https://x.com/<your name>`
2. Open the console: press `F12` (Mac: `Cmd`+`Option`+`J` in Chrome) and choose **Console**.
3. Open [delete-tweets.js](delete-tweets.js) and copy all of it.
4. To keep some posts, add their IDs to `KEEP` at the top. The ID is the number at the end of the post's address.
5. Paste the script into the console, press `Enter` and confirm.
6. Leave the tab open and the computer awake.
7. When it says nothing is left, do the same on your **Replies** tab: `https://x.com/<your name>/with_replies`

**To stop:** reload the page, or type `__stopWipe = true` in the console.

## Good to know

- It only runs on the profile of the account you're logged in to, and asks before it starts.
- Your browser may ask you to type "allow pasting" first. That warning is there for a good reason: only paste code you have read or trust.
- If it finds nothing to delete, set X to English. The script recognises the word "Delete" in a few languages only.
- X shows only part of the posts of large accounts. If your profile still counts posts at the end, reload and run it again later.
- X can change its website at any time, and the script may stop working then.
- X's rules restrict automated use of the website, so your account could be limited. Use it at your own risk.

Not affiliated with X.
