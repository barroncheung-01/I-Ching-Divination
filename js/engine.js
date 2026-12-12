/* Cast logic, King Wen lookup, and composed interpretation. */
(function (root) {
  const data = root.IChingData;
  if (!data) throw new Error("IChingData missing");

  const byKey = new Map(data.hexagrams.map((h) => [h.key, h]));
  const byNumber = new Map(data.hexagrams.map((h) => [h.number, h]));

  const VALUE_NAME = { 6: "老陰", 7: "少陽", 8: "少陰", 9: "老陽" };

  function isYang(value) {
    return value === 7 || value === 9;
  }

  function keyFromValues(values) {
    return values.map((v) => (isYang(v) ? "1" : "0")).join("");
  }

  function assertValues(values) {
    if (!Array.isArray(values) || values.length !== 6) {
      throw new Error("需要六爻");
    }
    for (const v of values) {
      if (v !== 6 && v !== 7 && v !== 8 && v !== 9) throw new Error("爻值須為六、七、八、九");
    }
  }

  function readingOf(number) {
    const r = data.readings[String(number)];
    if (!r) throw new Error("缺少第" + number + "卦解讀");
    return r;
  }

  function lineViews(values, hex) {
    const views = [];
    for (let i = 5; i >= 0; i -= 1) {
      const value = values[i];
      const changing = value === 6 || value === 9;
      views.push({
        index: i,
        label: hex.lines[i].label,
        yang: isYang(value),
        changing,
        mark: value === 6 ? "○" : value === 9 ? "×" : "",
        value,
        kind: VALUE_NAME[value],
      });
    }
    return views;
  }

  function throwCoin() {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return (buf[0] & 1) === 0 ? 2 : 3;
  }

  function randomCast() {
    const coins = [];
    const values = [];
    for (let i = 0; i < 6; i += 1) {
      const row = [throwCoin(), throwCoin(), throwCoin()];
      coins.push(row);
      values.push(row[0] + row[1] + row[2]);
    }
    return { values, coins };
  }

  function weighted(primaryStance, lineStances, resultStance, n) {
    const avg = lineStances.length
      ? lineStances.reduce((a, b) => a + b, 0) / lineStances.length
      : 0;
    let pw;
    let lw;
    let rw;
    if (n === 0) {
      pw = 0.55;
      lw = 0;
      rw = 0.45;
    } else if (n === 1) {
      pw = 0.42;
      lw = 0.36;
      rw = 0.22;
    } else if (n === 2) {
      pw = 0.34;
      lw = 0.34;
      rw = 0.32;
    } else if (n === 3) {
      pw = 0.28;
      lw = 0.32;
      rw = 0.4;
    } else if (n === 4) {
      pw = 0.22;
      lw = 0.28;
      rw = 0.5;
    } else if (n === 5) {
      pw = 0.18;
      lw = 0.26;
      rw = 0.56;
    } else {
      pw = 0.16;
      lw = 0.24;
      rw = 0.6;
    }
    return pw * primaryStance + lw * avg + rw * resultStance;
  }

  function verdict(score, conflict) {
    if (conflict) return "短期與服畢方向不同，宜分開看。";
    if (score >= 1.35) return "此方大致相宜，對健康偏向有助。";
    if (score >= 0.45) return "此方可以考慮，宜守分寸。";
    if (score > -0.45) return "利害相參，宜再看是否相宜。";
    if (score > -1.25) return "未見支持照方服用，宜再審。";
    return "不利於照此方逕行，宜重審。";
  }

  function synthesize(model) {
    const n = model.changing.length;
    const labels = model.changing.map((c) => c.label);
    const ps = model.primaryReading.primary.stance;
    const rs = model.resultReading.result.stance;
    const lineStances = model.changing.map((c) => c.stance);
    if (model.yong) lineStances.push(model.yong.stance);
    const conflict = ps !== 0 && rs !== 0 && Math.sign(ps) !== Math.sign(rs);
    const close = verdict(weighted(ps, lineStances, rs, n), conflict);
    let lead;
    if (n === 0) lead = "無變爻，服畢仍是同一卦。";
    else if (model.yong) lead = "六爻皆變，兼讀" + model.yong.label + "。";
    else lead = "變爻為" + labels.join("、") + "。";
    return [lead + close];
  }

  /* ---------- 單一變爻與處方判斷 ---------- */

  function changingCount(values) {
    return values.filter((v) => v === 6 || v === 9).length;
  }

  function hasSingleChange(values) {
    return Array.isArray(values) && values.length === 6 &&
      values.every((v) => v === 6 || v === 7 || v === 8 || v === 9) &&
      changingCount(values) === 1;
  }

  /* Three-coin casts, repeated internally until exactly one line changes.
     Only the accepted cast is returned; rejected casts are never shown. */
  function singleChangeCast(throwFn) {
    const draw = throwFn || randomCast;
    for (let attempt = 0; attempt < 100000; attempt += 1) {
      const cast = draw();
      if (hasSingleChange(cast.values)) return cast;
    }
    throw new Error("未能取得單一變爻");
  }

  const VERDICT_TEXT = {
    auspicious: "高度適合，對健康有助。",
    conditional: "基本對症，須按時按量服用，並遵守醫囑與忌口。",
    wujiu: "處方安全，無大礙，未必有奇效，但不傷身。",
    jianzhen: "基本對症，見效較慢，須堅持按時服用，並嚴格忌口。",
    caution: "處方或有偏差、阻滯或風險，宜警惕，並考慮調整藥方或劑量。",
    adverse: "不適合，不建議服用，宜重新審視。",
    "stance-good": "爻辭未明言吉凶，此爻偏吉，處方偏向適合。",
    "stance-bad": "爻辭未明言吉凶，此爻偏凶，宜再審視。",
    "stance-even": "爻辭未明言吉凶，此爻偏平，宜參臨床判斷。",
  };

  const TREND_TEXT = {
    up: "趨勢：本卦偏凶而之卦偏吉，初期或有不適，最終對健康有裨益，建議服用。",
    down: "趨勢：本卦偏吉而之卦偏凶，初期看似對症，久服可能有弊端或反覆，不宜久服，宜設停損點。",
  };

  function normalizeText(text) {
    return String(text).replace(/无/g, "無");
  }

  function splitClauses(text) {
    const t = normalizeText(text);
    const out = [];
    let cur = "";
    let question = false;
    for (const ch of t) {
      if ("，。；：？！、".includes(ch)) {
        if (cur) out.push({ s: cur, question });
        cur = "";
        question = ch === "？";
      } else {
        cur += ch;
      }
    }
    if (cur) out.push({ s: cur, question });
    return out;
  }

  const JUDGE_RULES = [
    { re: /勿藥有喜/g, kind: "auspicious" },
    { re: /吉無不利|無不利|無不吉/g, kind: "auspicious" },
    { re: /悔亡|無悔|無祇悔/g, kind: "auspicious" },
    { re: /勿恤|勿憂|勿疑/g, kind: "auspicious" },
    { re: /終無咎|無大咎|無咎|匪咎|何其咎|何咎/g, kind: "conditional", tag: "wujiu" },
    { re: /無眚/g, kind: "conditional", tag: "wujiu" },
    { re: /不利有攸往|不利涉大川|無攸利/g, kind: "adverse" },
    { re: /貞凶|終凶|征凶|往凶|大凶/g, kind: "adverse" },
    { re: /貞厲/g, kind: "caution" },
    { re: /有悔|有厲/g, kind: "caution" },
    { re: /終吝|小吝|往吝/g, kind: "caution" },
    { re: /利艱貞/g, kind: "conditional", tag: "jianzhen" },
    { re: /利居貞|利永貞|利貞|可貞|貞吉/g, kind: "conditional" },
    { re: /利有攸往|利見大人|利涉大川/g, kind: "conditional" },
    { re: /有終|可小事/g, kind: "conditional" },
    { re: /元吉|大吉/g, kind: "auspicious" },
    { re: /終吉|征吉|行吉|往吉|居吉/g, kind: "auspicious" },
    { re: /有喜|有慶|有福/g, kind: "auspicious" },
    { re: /勿用|不可/g, kind: "adverse" },
    { re: /不利/g, kind: "adverse" },
    { re: /厲|危/g, kind: "caution" },
    { re: /吝/g, kind: "caution" },
    { re: /悔/g, kind: "caution" },
    { re: /恤/g, kind: "caution" },
    { re: /凶/g, kind: "adverse" },
    { re: /災|眚/g, kind: "adverse" },
    { re: /吉/g, kind: "auspicious" },
    { re: /得|獲/g, kind: "auspicious", tag: "aux" },
    { re: /破|折|毀|敗|喪/g, kind: "adverse", tag: "aux" },
    { re: /亡/g, kind: "adverse", tag: "aux" },
    { re: /血|泣|號/g, kind: "adverse", tag: "aux" },
    { re: /疾/g, kind: "adverse", tag: "aux" },
  ];

  function findKeywordHits(fullText) {
    const work = fullText.replace(/凶事/g, "＊＊").replace(/小人吉/g, "＊＊＊");
    const covered = new Array(work.length).fill(false);
    const hits = [];
    function free(start, len) {
      for (let i = start; i < start + len; i++) if (covered[i]) return false;
      return true;
    }
    function cover(start, len) {
      for (let i = start; i < start + len; i++) covered[i] = true;
    }
    for (const rule of JUDGE_RULES) {
      rule.re.lastIndex = 0;
      let m;
      while ((m = rule.re.exec(work))) {
        if (!free(m.index, m[0].length)) continue;
        hits.push({
          index: m.index,
          text: m[0],
          kind: rule.kind,
          tag: rule.tag || null,
          aux: rule.tag === "aux",
        });
        cover(m.index, m[0].length);
      }
    }
    hits.sort((a, b) => a.index - b.index);
    return hits;
  }

  function questionRanges(t) {
    const ranges = [];
    let cur = "";
    let curStart = 0;
    let qi = false;
    const flush = (punct) => {
      if (cur && qi) ranges.push([curStart, curStart + cur.length]);
      cur = "";
      qi = punct === "？";
    };
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if ("，。；：？！、".includes(ch)) {
        flush(ch);
        curStart = i + 1;
      } else {
        if (!cur) curStart = i;
        cur += ch;
      }
    }
    flush("");
    return ranges;
  }

  function stanceKind(stance) {
    return stance > 0 ? "stance-good" : stance < 0 ? "stance-bad" : "stance-even";
  }

  /* Four-tier judgment from the single changing line's classical text. */
  function judgeLine(text, stance) {
    const t = normalizeText(text);
    const qRanges = questionRanges(t);
    const inQuestion = (idx) => qRanges.some(([a, b]) => idx >= a && idx < b);
    const hits = findKeywordHits(t).filter((h) => !inQuestion(h.index));
    const decisive = hits.filter((h) => !h.aux);
    const pool = decisive.length ? decisive : hits.filter((h) => h.aux);
    if (!pool.length) return stanceKind(stance);
    const last = pool[pool.length - 1];
    let kind = last.kind;
    if (last.kind === "conditional" && last.tag === "wujiu") kind = "wujiu";
    else if (last.kind === "conditional" && last.tag === "jianzhen") kind = "jianzhen";

    /* Corrections for mixed verdicts:
       - an explicit 凶 (incl. 貞凶/征凶/終凶) followed only by 悔亡 is not promoted to tier 1 (節上六).
       - 利艱貞 followed by a plain 吉 stays tier 2 with the 利艱貞 wording (噬嗑九四).
       - 無攸利 / 凶 followed by 艱則吉 is conditional, tier 2 (大壯上六). */
    const plain = t.replace(/凶事/g, "＊＊");
    const xiongAt = plain.search(/凶/);
    if (kind === "auspicious" && xiongAt >= 0 && last.text === "悔亡" && last.index > xiongAt && !/吉/.test(plain.slice(xiongAt))) {
      return "adverse";
    }
    if (/利艱貞/.test(plain) && last.text === "吉" && plain.indexOf("利艱貞") < last.index) {
      return "jianzhen";
    }
    if (last.text === "吉" && /艱則吉/.test(plain) && plain.indexOf("艱則吉") + 2 === last.index) {
      return "conditional";
    }
    return kind;
  }

  function judgeCast(model) {
    if (!model.changing || model.changing.length !== 1) return null;
    const line = model.changing[0];
    const kind = judgeLine(line.classical, line.stance);
    const ps = model.primaryReading.primary.stance;
    const rs = model.resultReading.result.stance;
    let trend = null;
    if (ps < 0 && rs > 0) trend = "up";
    else if (ps > 0 && rs < 0) trend = "down";
    return {
      label: line.label,
      classical: line.classical,
      kind,
      verdict: VERDICT_TEXT[kind],
      trend,
      trendText: trend ? TREND_TEXT[trend] : "",
      primaryStance: ps,
      resultStance: rs,
    };
  }

    function buildCast(values, coins) {
    assertValues(values);
    if (coins != null) {
      if (!Array.isArray(coins) || coins.length !== 6) throw new Error("錢次須有六行");
      coins.forEach((row, i) => {
        if (!Array.isArray(row) || row.length !== 3) throw new Error("每爻三枚");
        const sum = row[0] + row[1] + row[2];
        if (sum !== values[i]) throw new Error("錢數與爻值不合");
      });
    }
    const primary = byKey.get(keyFromValues(values));
    if (!primary) throw new Error("找不到本卦");
    const resultValues = values.map((v) => (v === 6 ? 7 : v === 9 ? 8 : v));
    const result = byKey.get(keyFromValues(resultValues));
    if (!result) throw new Error("找不到之卦");
    const primaryReading = readingOf(primary.number);
    const resultReading = readingOf(result.number);
    const changing = [];
    values.forEach((value, index) => {
      if (value !== 6 && value !== 9) return;
      const lineReading = primaryReading.lines[index];
      changing.push({
        index,
        value,
        label: primary.lines[index].label,
        classical: primary.lines[index].text,
        vernacular: primary.lines[index].vernacular || "",
        stance: lineReading.stance,
        text: lineReading.text,
        mark: value === 6 ? "○" : "×",
        kind: VALUE_NAME[value],
      });
    });
    let yong = null;
    if (primary.number === 1 && values.every((v) => v === 9)) {
      yong = {
        label: "用九",
        classical: primary.yong.text,
        vernacular: primary.yong.vernacular || "",
        stance: primaryReading.yong.stance,
        text: primaryReading.yong.text,
      };
    } else if (primary.number === 2 && values.every((v) => v === 6)) {
      yong = {
        label: "用六",
        classical: primary.yong.text,
        vernacular: primary.yong.vernacular || "",
        stance: primaryReading.yong.stance,
        text: primaryReading.yong.text,
      };
    }
    const model = {
      values: values.slice(),
      coins: coins ? coins.map((row) => row.slice()) : null,
      resultValues,
      primary,
      result,
      primaryReading,
      resultReading,
      changing,
      yong,
      noChange: changing.length === 0,
      views: lineViews(values, primary),
      resultViews: lineViews(resultValues, result),
    };
    model.synthesis = synthesize(model);
    model.judgment = judgeCast(model);
    return model;
  }

  root.IChing = {
    buildCast,
    randomCast,
    singleChangeCast,
    hasSingleChange,
    changingCount,
    judgeLine,
    judgeCast,
    lineViews,
    keyFromValues,
    byKey,
    byNumber,
    hexagrams: data.hexagrams,
    VALUE_NAME,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
