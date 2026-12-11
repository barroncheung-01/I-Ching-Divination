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
    zhen: "基本對症，見效較慢或有反覆，宜耐心按時服用，並嚴格忌口。",
    good: "高度適合，藥到病除。",
    bad: "不適合或可能有明顯副作用，建議重新審視。",
    "stance-good": "爻辭未明言吉凶，此爻偏吉，處方偏向適合。",
    "stance-bad": "爻辭未明言吉凶，此爻偏凶，宜再審視。",
    "stance-even": "爻辭未明言吉凶，此爻偏平，宜參臨床判斷。",
  };

  const TREND_TEXT = {
    up: "趨勢：本卦偏凶而之卦偏吉，初期或有不適，最終對健康有裨益，建議服用。",
    down: "趨勢：本卦偏吉而之卦偏凶，初期看似對症，久服可能有弊端或反覆，不宜久服，宜設停損點。",
  };

  function splitClauses(text) {
    const t = String(text).replace(/无/g, "無");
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

  /* Returns +1 (auspicious wording), -1 (inauspicious wording) or 0. */
  function clauseScore(clause) {
    const s = clause.s.replace(/凶事/g, "").replace(/小人吉/g, "");
    if (clause.question) return 0;
    if (/咎$/.test(s) && !/無咎$/.test(s)) return 1; // 何其咎、何咎
    const hits = [];
    const good = /(吉|有喜|喜$|悔亡|無悔|無祇悔|無不利|無咎|無大咎|無眚)/g;
    const bad = /(凶|厲|吝|有悔|(?<!無)(?<!無祇)悔$|羞$|(?<!無)眚|(?<!無)咎$|災害|災$|無攸利)/g;
    let m;
    while ((m = good.exec(s))) hits.push([m.index, 1]);
    while ((m = bad.exec(s))) hits.push([m.index, -1]);
    if (!hits.length) return 0;
    hits.sort((a, b) => a[0] - b[0]);
    const signs = new Set(hits.map((h) => h[1]));
    if (signs.size === 1) return hits[0][1];
    return hits[hits.length - 1][1] * 0.5;
  }

  function stanceKind(stance) {
    return stance > 0 ? "stance-good" : stance < 0 ? "stance-bad" : "stance-even";
  }

  /* Level 1: judge only from the single changing line's classical text. */
  function judgeLine(text, stance) {
    const t = String(text).replace(/无/g, "無");
    const clauses = splitClauses(t);
    const scores = clauses.map(clauseScore);

    if (/貞吉|利艱貞/.test(t)) {
      if (!/凶/.test(t)) return "zhen";
      let lastZhen = -1;
      let lastXiong = -1;
      clauses.forEach((c, i) => {
        const s = c.s.replace(/凶事/g, "");
        if (/貞吉|利艱貞/.test(s)) lastZhen = i;
        if (/凶/.test(s)) lastXiong = i;
      });
      return lastZhen > lastXiong ? "zhen" : "bad";
    }

    let good = 0;
    let bad = 0;
    let lastSign = 0;
    scores.forEach((sc, i) => {
      if (sc > 0) { good += 1; lastSign = 1; }
      if (sc < 0) { bad += 1; lastSign = -1; }
    });
    if (!good && !bad) return stanceKind(stance);
    if (good && !bad) return "good";
    if (bad && !good) return "bad";

    /* Both sides appear: take the side that best represents the conclusion. */
    const plainXiong = clauses.some((c) => /(^|[^用])凶/.test(c.s.replace(/凶事/g, "")) && !/凶事/.test(c.s));
    if (/有疾厲/.test(t) && /畜臣妾吉/.test(t)) return "bad";
    if (/有它吝/.test(t) && good) return "good";
    const lastScored = scores.reduce((acc, sc, i) => (sc !== 0 ? i : acc), -1);
    if (lastScored >= 0 && scores[lastScored] > 0 && /吉/.test(clauses[lastScored].s)) return "good";
    if (/無攸利/.test(t) && !clauses.some((c) => /吉/.test(c.s))) return "bad";
    if (plainXiong) {
      const xiongIdx = clauses.reduce((acc, c, i) => (/凶/.test(c.s.replace(/凶事/g, "")) ? i : acc), -1);
      const resolved = clauses.some((c, i) => i > xiongIdx && /吉/.test(c.s));
      return resolved ? "good" : "bad";
    }
    if (good !== bad) return good > bad ? "good" : "bad";
    return lastSign > 0 ? "good" : "bad";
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
        stance: primaryReading.yong.stance,
        text: primaryReading.yong.text,
      };
    } else if (primary.number === 2 && values.every((v) => v === 6)) {
      yong = {
        label: "用六",
        classical: primary.yong.text,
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
