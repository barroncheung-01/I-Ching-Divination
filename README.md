# 處方後起卦

A static I Ching page for one fixed question, after a herbal prescription has been written:

「這個處方是否適合病人服用？會否對他健康有助？」

No server and no login. The page is Traditional Chinese.

## Open it

Open `index.html` in a desktop or phone browser. A double-click is enough; the scripts are ordinary files, not modules, so it works from a folder.

Or, from this directory:

```bash
python3 -m http.server 8765
```

Then open `http://127.0.0.1:8765/`.

Press **起卦**. The cast is the three-coin method: heads (字) = 3, tails (背) = 2, six lines from the bottom. 6 old yin (changes, marked ○), 7 young yang, 8 young yin, 9 old yang (changes, marked ×). Changing lines are red. Randomness is `crypto.getRandomValues`.

The last eight casts stay in this browser (`localStorage`).

On a phone, open the hosted page in Safari or Chrome and add it to the Home Screen. The manifest, icons, and service worker use paths relative to this folder, so the site can live in a subdirectory. After that, it opens without the browser toolbar where the phone supports it, and the cached page still opens offline.

To reopen one fixed cast, for checking rather than for a new divination:

`index.html?lines=7,6,9,8,7,9`

The six numbers run from the bottom line upward.

## Tests

```bash
node --test test/iching.test.mjs
```

That checks all 64 King Wen keys, line labels, the resulting hexagram, and 用九 / 用六.

## Texts and interpretations

Classical 卦辭, 爻辭, and the 大象 are the received *Zhouyi* (通行本), checked against the Chinese Wikisource text of 《周易》 and then adjusted where that text’s punctuation or variant characters would change the usual received reading. Notable choices, all stated rather than silent:

- Orthography in the classical lines keeps 无, as the received *Zhouyi* does. The commentary uses 無.
- 《剝》 is read 不利有攸往, as one phrase.
- 《既濟》 is punctuated 亨，小利貞，初吉終亂. The characters are 亨小利貞初吉終亂; another punctuation is 亨小，利貞.
- 《萃》 includes the opening 亨 of the received text.
- 《革》 uses 己日, not 已日.
- 《履》上九 is 考祥. 《大有》上九 is 自天祐之. 《夬》初九 is 為吝. 《大畜》九三 is 曰閑輿衛, without an extra 吉. 《明夷》六四 is 出于門庭. 《渙》初六 is 用拯馬壯，吉, without 悔亡.
- Where Wikisource records two graphs, the received graph is used (for example 小畜 輿說輻, 大畜 輿說輹, 臘肉, 苞桑, 童牛之牿).
- 《漸》上九 follows the received text 鴻漸于陸. Some editors emend 陸 to 逵.

The page shows the two hexagram figures, a short 卦辭 when the received text is one brief line, the 爻辭 of changing lines, and a one- or two-sentence reading for 本卦, each changing line, and 之卦. 象傳 is not shown. 用九 is read only when all six lines of 乾 are 9; 用六 only when all six lines of 坤 are 6.

This is a reference for the practitioner. It is not a diagnosis, and it does not claim that a medicine will or will not work. Clinical judgment stays first.

The typeface is Noto Serif TC, under the SIL Open Font License (`fonts/OFL.txt`).
