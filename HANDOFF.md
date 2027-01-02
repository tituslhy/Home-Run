# Dad Band coach handoff

The coach PR comes from branch `claude/clean-home-screen`, which holds all of `codex/coach-voice` plus the home screen fix. Push further work there, or it won't be in the PR. The first coach commit is `e46ad34`. Not merged or deployed yet.

## Done

294 offline MP3 clips share the band's Web Audio clock. Music dips for speech and both pause together. No browser speech engine or speech retries. Both new jokes have recordings. The 280 unit tests and 14 muted Chromium scenarios passed before restoring the two original captions below. All clips decoded. The iPhone preview covered one exercise only.

The home screen's 52 degree line no longer swears with the girls. Version 0.1.17 and 281 unit tests pass. The browser tests have not been run since the two captions came back, and the new `ears` scenario has never been run.

## Next, in order

1. Keep every existing line verbatim. Compare against `git show 0cf9e2c:js/copy.js` and the old `onBar` in `js/main.js`. Record the two original REST entries with null keys as `mailOriginal` and `houseOriginal`. They currently show captions with spoken praise. Keep the newer jokes as separate entries. Check “Next up” against the original “Next”. Use Big One and Little One in recordings. Personal names stay on the device.
2. Keep every girls workout clean even with mild off. Check all exercise cues, countdowns, swaps, praise and rests by ear. Keep `mildNow()` and `copy.spoken` in sync. Check for voice drift on unusual weights and kids’ prompts.
3. Bump the version in sw.js, package.json and index.html together when you add the recordings. Run `npm test`, then `npm start` and `node tests/e2e.mjs` with Playwright. Keep speakers disconnected for tests. Verify on an actual iPhone Home Screen install over HTTPS, including offline, pause, side changes and the cue after “Warm up!”.

## Add recordings

Sound VoiceCaster, English, default sampling. Find the catalog voice whose description starts “Native English, General American. Man, mid-50s. Former wire walker coaching his first rehearsal back.” Use its original voice_id with Sound `extend_audio` for each batch. Set caption.language to `en` and caption.description to

> A friendly and encouraging fitness coach recording individual voice prompts. Speak directly to one listener, warmly, with crisp consonants and steady energy, an easy confident smile, and brisk natural phrasing. Each separate prompt stands on its own with a clear silent pause between prompts. Stay at exactly the same close mic distance, clean studio speech.

Use timed transcript rows with start, end and exact text. Start at 0.35 s, allow 0.71 s between phrases and 0.65 s at the end. Keep WAV and matching DAT private. Listen, split at silence, retain 60 ms before and 100 ms after, fade edges 10 ms, match levels. Encode mono 24 kHz MP3 at 56 kbps with libmp3lame.

```sh
node dev/pack-voice.mjs unpack
# Add <key>.mp3 files to dev/clips. Use <key>Clean.mp3 for [spicy|mild] variants.
node dev/pack-voice.mjs pack
# Delete dev/clips when you're done. Git ignores it, and unpack won't write over it.
```

Update keys in js/copy.js, keep js/coach.js and tests/coach.test.js aligned and commit voice/coach.bin.
