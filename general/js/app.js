(function () {
  const HISTORY_KEY = "barron-iching-general-casts-v1";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const castButton = document.getElementById("cast");
  const status = document.getElementById("status");
  const results = document.getElementById("results");
  const historyBox = document.getElementById("history");
  const questionBox = document.getElementById("question");

  const QUESTION_KEY = "barron-iching-general-question-v1";
  const DEFAULT_QUESTION = "請寫下您想問的事";

  function fitQuestion() {
    if (!questionBox) return;
    if (window.CSS && CSS.supports && CSS.supports("field-sizing", "content")) return;
    questionBox.style.height = "auto";
    questionBox.style.height = questionBox.scrollHeight + "px";
  }

  function currentQuestion() {
    if (!questionBox) return "";
    const value = questionBox.value.trim();
    return value === DEFAULT_QUESTION ? "" : value;
  }

  function selectDefaultQuestion() {
    if (!questionBox || questionBox.value.trim() !== DEFAULT_QUESTION) return;
    try { questionBox.select(); } catch (err) { /* ignore */ }
  }

  if (questionBox) {
    try {
      const saved = localStorage.getItem(QUESTION_KEY);
      questionBox.value = saved === null ? DEFAULT_QUESTION : saved;
    } catch (err) {
      questionBox.value = DEFAULT_QUESTION;
    }
    questionBox.placeholder = "請在此寫下您想問的事";
    questionBox.addEventListener("focus", selectDefaultQuestion);
    questionBox.addEventListener("input", () => {
      fitQuestion();
      shotReady = null;
      try {
        localStorage.setItem(QUESTION_KEY, questionBox.value);
      } catch (err) {
        /* private mode */
      }
    });
    window.addEventListener("resize", fitQuestion);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitQuestion);
    fitQuestion();
  }

  function el(tag, props, children) {
    const node = document.createElement(tag);
    if (props) {
      Object.keys(props).forEach((key) => {
        const value = props[key];
        if (key === "class") node.className = value;
        else if (key === "text") node.textContent = value;
        else if (value != null) node.setAttribute(key, value);
      });
    }
    (children || []).forEach((child) => {
      if (child != null) node.append(child);
    });
    return node;
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function figure(views, title) {
    const rows = views.map((view) => {
      const bar = view.yang
        ? el("span", { class: "bar" })
        : el("span", { class: "bar broken" }, [el("i"), el("i")]);
      const row = el(
        "div",
        { class: view.changing ? "yao changing" : "yao" },
        [
          el("p", { class: "pos", text: view.label }),
          bar,
          el("p", { class: "mark", text: view.mark }),
        ]
      );
      const state = view.changing ? "，變" : "，不變";
      row.setAttribute(
        "aria-label",
        view.label + (view.yang ? "，陽" : "，陰") + state + (view.mark ? "，" + view.mark : "")
      );
      return row;
    });
    return el("div", { class: "figure", role: "img", "aria-label": title }, rows);
  }

  /* 之卦變爻：變爻翻轉後，同一爻位在之卦裡的爻辭。 */
  function changedLine(cast, line) {
    if (!line || line.index == null || !cast.result || !Array.isArray(cast.result.lines)) return null;
    const src = cast.result.lines[line.index];
    if (!src) return null;
    return {
      label: src.label,
      classical: src.text,
      vernacular: src.vernacular || "",
    };
  }

  function lineArticle(hexName, line, primary) {
    const role = primary ? "本卦" : "之卦";
    return el("div", { class: "line-stack" }, [
      el("p", { class: "line-role", text: role }),
      el("article", { class: primary ? "line-block line-primary" : "line-block line-result" }, [
        el("h3", { class: "line-heading", "aria-label": role + " " + hexName + " 變爻 " + line.label }, [
          el("span", { class: "line-mark", text: hexName }),
          el("span", { class: "line-k", text: "變爻" }),
          el("span", { class: "line-mark", text: line.label }),
        ]),
        el("p", { class: "quote answer-quote", text: line.classical }),
        el("div", { class: "vernacular-block" }, [
          el("p", { class: "vernacular-k", text: "白話" }),
          el("p", { class: "vernacular", text: line.vernacular || "" }),
        ]),
      ]),
    ]);
  }

  function hexCard(hex, views, role, note, hint) {
    const aria = role + "，" + note + "，" + hex.fullName;
    const title = [
      el("h3", { class: "hex-name", text: "第" + hex.number + "卦 · " + hex.name }),
      el("p", { class: "full-name", text: hex.fullName }),
      el("p", { class: "judgment", text: hex.judgment }),
    ];
    return el("article", { class: "hex-card" }, [
      el("div", { class: "hex-head" }, [
        el("p", { class: "role", text: role }),
        el("p", { class: "role-note", text: note }),
      ]),
      figure(views, aria),
      el("div", { class: "hex-title" }, title),
      el("div", {
        class: "hex-hint",
        id: role === "本卦" ? "primary-reading" : "result-reading",
      }, [
        el("p", { class: "hex-hint-text", text: hint }),
      ]),
    ]);
  }

  function render(cast) {
    results.hidden = false;
    results.replaceChildren();

    const line = cast.changing[0];
    const j = cast.judgment;
    const changed = changedLine(cast, line);

    const changingSection = el("section", { class: "panel answer", id: "lines" }, [
      el("h2", {}, ["變爻", el("span", { class: "role-note", text: "關鍵轉折 · 最重要的答案" })]),
      el("div", { class: "line-pair" }, [
        lineArticle(cast.primary.fullName, line, true),
        changed ? lineArticle(cast.result.fullName, changed, false) : null,
      ]),
    ]);
    let verdict = null;
    if (j) {
      verdict = el("div", { class: "verdict verdict-" + j.kind, id: "verdict" }, [
        el("p", { class: "verdict-k" }, [
          "判斷",
          el("span", { class: "verdict-basis", text: "依本卦變爻" }),
        ]),
        el("p", { class: "verdict-main", text: j.verdict }),
      ]);
      if (j.trendText) verdict.append(el("p", { class: "verdict-trend", text: j.trendText }));
    }

    results.append(
      el("div", { class: "pair" }, [
        hexCard(cast.primary, cast.views, "本卦", "事情現狀", "現狀：" + cast.primaryReading.primary.text),
        hexCard(cast.result, cast.resultViews, "之卦", "發展與結果趨勢", "趨勢：" + cast.resultReading.result.text),
      ]),
      changingSection,
      ...(verdict ? [verdict] : []),
      el("p", { class: "note", text: "僅供參照，仍須結合實際情況判斷。" }),
      shotBar(cast)
    );
    status.textContent = cast.primary.name + "之" + cast.result.name + "，變爻" + line.label + "。";
  }

  /* ---------- 一鍵截圖 ---------- */

  const SHOT = {
    paper: "#FFFFFF",
    ink: "#1E2B24",
    soft: "#4C5E53",
    line: "#D3DED0",
    moss: "#1F4A38",
    change: "#1F4A38",
    quiet: "#9BBFA6",
    primaryText: "#1E2B24",
    primaryBar: "#1F4A38",
    resultText: "#1F4A38",
    resultBar: "#1F4A38",
    block: "#EDF2EA",
    verdictBg: "#E1EBDD",
    edge: "#2E6B4F",
    divider: "#7FA894",
    serif: '"Noto Serif TC", "Songti TC", "PMingLiU", serif',
  };

  /* The image is drawn ahead of time, so the tap can open the share sheet
     directly (iPhone only allows sharing straight from a tap). */
  let shotReady = null; // { cast, question, blob }

  function prepareShot(cast) {
    const question = currentQuestion();
    if (shotReady && shotReady.cast === cast && shotReady.question === question) {
      if (shotReady.blob) return Promise.resolve(shotReady.blob);
      if (shotReady.pending) return shotReady.pending;
    }
    const entry = { cast, question, blob: null, pending: null };
    shotReady = entry;
    entry.pending = makeShot(cast).then((blob) => {
      entry.blob = blob;
      entry.pending = null;
      return blob;
    }, (err) => {
      if (shotReady === entry) shotReady = null;
      throw err;
    });
    return entry.pending;
  }

  function whatsAppIcon() {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "wa-logo");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("fill", "currentColor");
    path.setAttribute("d", "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.589 5.945L0 24l6.335-1.652a11.882 11.882 0 0 0 5.71 1.454h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z");
    svg.append(path);
    return svg;
  }

  function whatsAppButton() {
    return el("button", { class: "shot-btn shot-share-whatsapp", type: "button" }, [
      whatsAppIcon(),
      el("span", { text: "WhatsApp" }),
    ]);
  }

  /* Same PNG as 拷貝圖片, image only. File share opens the system sheet; otherwise download and open WhatsApp. */
  function shareShotToWhatsApp(cast, note) {
    const question = currentQuestion();
    const ready = shotReady && shotReady.cast === cast && shotReady.question === question && shotReady.blob;
    if (ready) {
      sendPngToWhatsApp(shotReady.blob, note);
      return;
    }
    note.textContent = "正在產生圖片…";
    prepareShot(cast).then((blob) => {
      sendPngToWhatsApp(blob, note);
    }).catch((err) => {
      console.error(err);
      note.textContent = "圖片未能產生，請再試一次。";
    });
  }

  function sendPngToWhatsApp(blob, note) {
    const file = new File([blob], shotFileName(), { type: "image/png" });
    const payload = { files: [file] };
    let canShare = false;
    try {
      canShare = !!(navigator.share && (!navigator.canShare || navigator.canShare(payload)));
    } catch (err) {
      canShare = false;
    }
    if (!canShare) {
      fallbackWhatsApp(blob, note);
      return;
    }
    navigator.share(payload).then(() => {
      note.textContent = "";
    }).catch((err) => {
      if (err && err.name === "AbortError") {
        note.textContent = "";
        return;
      }
      console.error(err);
      fallbackWhatsApp(blob, note);
    });
  }

  function fallbackWhatsApp(blob, note) {
    const png = blob && blob.type === "image/png" ? blob : new Blob([blob], { type: "image/png" });
    const url = URL.createObjectURL(png);
    const link = document.createElement("a");
    link.href = url;
    link.download = shotFileName();
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    let opened = null;
    try {
      opened = window.open("https://wa.me/", "_blank", "noopener");
    } catch (err) {
      opened = null;
    }
    note.textContent = opened
      ? "已下載圖片，請在 WhatsApp 選擇這張圖片傳送。"
      : "已下載圖片。請開啟 WhatsApp，選擇這張圖片傳送。";
  }

  function shotBar(cast) {
    const button = el("button", { class: "shot-btn", type: "button", text: "一鍵截圖" });
    const copyButton = el("button", { class: "shot-btn shot-copy-direct", type: "button", text: "拷貝圖片" });
    const waButton = whatsAppButton();
    const questionButton = el("button", { class: "shot-btn shot-copy-question", type: "button", text: "拷貝提問" });
    const note = el("p", { class: "shot-status", role: "status" });
    prepareShot(cast).catch((err) => console.error(err));
    button.addEventListener("click", () => {
      const question = currentQuestion();
      if (shotReady && shotReady.cast === cast && shotReady.question === question && shotReady.blob) {
        deliverShot(shotReady.blob, note).catch((err) => console.error(err));
        return;
      }
      button.disabled = true;
      note.textContent = "正在產生圖片…";
      prepareShot(cast)
        .then((blob) => deliverShot(blob, note))
        .catch((err) => {
          console.error(err);
          note.textContent = "圖片未能產生，請再試一次。";
        })
        .then(() => {
          button.disabled = false;
        });
    });
    copyButton.addEventListener("click", () => {
      copyDirectShot(cast, note);
    });
    waButton.addEventListener("click", () => {
      shareShotToWhatsApp(cast, note);
    });
    questionButton.addEventListener("click", () => {
      copyQuestionText(note);
    });
    return el("div", { class: "shot-bar" }, [
      el("div", { class: "shot-row" }, [button, copyButton, waButton, questionButton]),
      note,
    ]);
  }

  function plainTextSupported() {
    return !!(navigator.clipboard
      && typeof navigator.clipboard.write === "function"
      && typeof ClipboardItem !== "undefined");
  }

  // Only text/plain. text/html or an image would paste the wrong thing into a caption.
  function writePlainText(text) {
    const blob = new Blob([text], { type: "text/plain" });
    try {
      return navigator.clipboard.write([
        new ClipboardItem({ "text/plain": Promise.resolve(blob) }),
      ]);
    } catch (err) {
      return navigator.clipboard.write([
        new ClipboardItem({ "text/plain": blob }),
      ]);
    }
  }

  function copyQuestionText(note) {
    const text = currentQuestion();
    if (!text) {
      note.textContent = "尚未填寫提問。";
      return;
    }
    if (!plainTextSupported()) {
      note.textContent = "此瀏覽器未能拷貝提問。";
      return;
    }
    let pending;
    try {
      pending = writePlainText(text);
    } catch (err) {
      console.error(err);
      note.textContent = "此瀏覽器未能拷貝提問。";
      return;
    }
    pending.then(() => {
      note.textContent = "已拷貝提問";
    }).catch((err) => {
      console.error(err);
      note.textContent = "未能拷貝提問。";
    });
  }

  function copyDirectShot(cast, note) {
    if (!clipboardImageSupported()) {
      note.textContent = copyStatusMessage({ code: "unsupported" });
      return;
    }
    const question = currentQuestion();
    const ready = shotReady && shotReady.cast === cast && shotReady.question === question && shotReady.blob;
    const source = ready ? shotReady.blob : prepareShot(cast);
    if (!ready) note.textContent = "正在產生圖片…";
    let pending;
    try {
      pending = writeShotPng(source);
    } catch (err) {
      console.error(err);
      note.textContent = copyStatusMessage(err);
      return;
    }
    pending.then(() => {
      note.textContent = "已拷貝圖片";
    }).catch((err) => {
      console.error(err);
      note.textContent = copyStatusMessage(err);
    });
  }

  function wrapText(ctx, text, maxWidth) {
    const lines = [];
    // 標點不可出現在行首：句號、逗號等跟著前一個字一起留在上一行。
    const noLineStart = "。，、；：？！）」』】》〉”’…·,.;:?!)]}";
    const noLineEnd = "（「『【《〈“‘([{";
    String(text).split("\n").forEach((para) => {
      if (para === "") {
        lines.push("");
        return;
      }
      const chars = Array.from(para);
      let line = "";
      for (let i = 0; i < chars.length; i++) {
        const ch = chars[i];
        const trial = line + ch;
        if (line && ctx.measureText(trial).width > maxWidth) {
          if (noLineStart.includes(ch)) {
            // 標點跟隨前字，允許略微超出行寬
            line = trial;
            continue;
          }
          // 開引號、開括號不可留在行尾
          let carry = "";
          while (line.length > 1 && noLineEnd.includes(line[line.length - 1])) {
            carry = line[line.length - 1] + carry;
            line = line.slice(0, -1);
          }
          lines.push(line);
          line = carry + ch;
        } else {
          line = trial;
        }
      }
      lines.push(line);
    });
    return lines;
  }

  async function ensureFonts() {
    if (!document.fonts || !document.fonts.load) return;
    try {
      await Promise.all([
        document.fonts.load('400 32px "Noto Serif TC"', "所問本卦變爻之卦"),
        document.fonts.load('600 32px "Noto Serif TC"', "所問本卦變爻之卦"),
      ]);
      await document.fonts.ready;
    } catch (err) {
      /* fall back to system serif */
    }
  }

  function drawFigure(ctx, views, cx, top, box) {
    const barW = box ? box.barW : 190;
    const barH = box ? box.barH : 18;
    const gap = box ? box.gap : 14;
    const labelSize = box ? box.labelSize : 24;
    const markSize = box ? box.markSize : 30;
    const labelGap = box ? box.labelGap : 18;
    const markGap = box ? box.markGap : 30;
    const rowH = barH + gap;
    const left = cx - barW / 2;
    ctx.textBaseline = "middle";
    views.forEach((view, i) => {
      const mid = top + i * rowH + barH / 2;
      const color = view.changing ? SHOT.change : SHOT.quiet;
      ctx.fillStyle = view.changing ? SHOT.change : SHOT.soft;
      ctx.font = "400 " + labelSize + "px " + SHOT.serif;
      ctx.textAlign = "right";
      ctx.fillText(view.label, left - labelGap, mid);
      ctx.fillStyle = color;
      if (view.yang || !view.changing) {
        ctx.fillRect(left, mid - barH / 2, barW, barH);
      } else {
        const seg = barW * 0.43;
        ctx.fillRect(left, mid - barH / 2, seg, barH);
        ctx.fillRect(left + barW - seg, mid - barH / 2, seg, barH);
      }
      if (view.mark) {
        ctx.fillStyle = SHOT.change;
        ctx.font = "400 " + markSize + "px " + SHOT.serif;
        ctx.textAlign = "center";
        ctx.fillText(view.mark, left + barW + markGap, mid + 1);
      }
    });
    ctx.textBaseline = "alphabetic";
    return views.length * rowH - gap;
  }

  async function makeShot(cast) {
    await ensureFonts();
    const W = 750;
    const pad = 56;
    const inner = W - pad * 2;
    const scale = 2;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    const question = currentQuestion();
    const items = [];

    // Pass 1: lay out with a measuring context.
    ctx.font = "600 30px " + SHOT.serif;
    const qLines = question ? wrapText(ctx, "「" + question + "」", inner) : ["（未填所問）"];

    const lineItems = cast.changing.slice(0, 1).map((item) => {
      const changed = changedLine(cast, item);
      return {
        label: item.label,
        text: item.classical,
        vernacular: item.vernacular || "",
        resultLabel: changed ? changed.label : "",
        resultText: changed ? changed.classical : "",
        resultVernacular: changed ? changed.vernacular : "",
      };
    });
    ctx.font = "600 28px " + SHOT.serif;
    lineItems.forEach((item) => {
      item.lines = item.text ? wrapText(ctx, item.text, inner - 26) : [];
      item.resultLines = item.resultText ? wrapText(ctx, item.resultText, inner - 26) : [];
    });
    ctx.font = "400 28px " + SHOT.serif;
    lineItems.forEach((item) => {
      item.vernLines = item.vernacular ? wrapText(ctx, item.vernacular, inner - 26) : [];
      item.resultVernLines = item.resultVernacular ? wrapText(ctx, item.resultVernacular, inner - 26) : [];
    });
    const primaryReadingText = "現狀：" + cast.primaryReading.primary.text;
    const resultReadingText = "趨勢：" + cast.resultReading.result.text;
    const judgment = cast.judgment;
    ctx.font = "600 27px " + SHOT.serif;
    const verdictLines = judgment ? wrapText(ctx, judgment.verdict, inner - 28) : [];
    ctx.font = "400 27px " + SHOT.serif;
    const trendLines = judgment && judgment.trendText ? wrapText(ctx, judgment.trendText, inner - 28) : [];

    let y = 0;
    const ops = [];
    const rule = (yy, color, width, dashed) => ops.push((c) => {
      c.strokeStyle = color || SHOT.line;
      c.lineWidth = width || 1.5;
      c.setLineDash(dashed ? [7, 6] : []);
      c.beginPath();
      c.moveTo(pad, yy);
      c.lineTo(W - pad, yy);
      c.stroke();
      c.setLineDash([]);
    });
    const heading = (title, note) => {
      const top = y;
      ops.push((c) => {
        c.textAlign = "left";
        c.textBaseline = "alphabetic";
        c.fillStyle = SHOT.moss;
        c.font = "600 32px " + SHOT.serif;
        c.fillText(title, pad, top + 32);
        if (note) {
          const w = c.measureText(title).width;
          c.fillStyle = SHOT.soft;
          c.font = "400 26px " + SHOT.serif;
          c.fillText(note, pad + w + 18, top + 31);
        }
      });
      y += 32;
    };
    /* 本卦與之卦同一水平。卦辭用正文色，其下輔助句較小較淡，以虛線分開。 */
    const hexPair = (left, right) => {
      const gapX = 28;
      const colW = (inner - gapX) / 2;
      const box = { barW: 158, barH: 16, gap: 11, labelSize: 22, markSize: 26, labelGap: 10, markGap: 14 };
      const figH = 6 * (box.barH + box.gap) - box.gap;
      const cols = [left, right];
      const textW = colW - 16;
      cols.forEach((col) => {
        ctx.font = "400 22px " + SHOT.serif;
        col.noteLines = wrapText(ctx, col.note, textW);
        ctx.font = "600 30px " + SHOT.serif;
        col.nameLines = wrapText(ctx, "第" + col.hex.number + "卦 · " + col.hex.name, textW);
        ctx.font = "400 19px " + SHOT.serif;
        col.judgeLines = col.hex.judgment ? wrapText(ctx, col.hex.judgment, textW) : [];
        ctx.font = "400 20px " + SHOT.serif;
        col.hintLines = col.hint ? wrapText(ctx, col.hint, textW) : [];
      });
      const noteRows = Math.max(left.noteLines.length, right.noteLines.length);
      y += 26;
      const roleTop = y;
      const noteTop = roleTop + 40;
      const figTop = noteTop + noteRows * 30 + 12;
      const nameTop = figTop + figH + 20;
      cols.forEach((col) => {
        let cursor = nameTop;
        col.nameBase = cursor;
        cursor += col.nameLines.length * 40;
        col.fullBase = cursor;
        cursor += 36;
        col.judgeBase = cursor;
        cursor += col.judgeLines.length * 28;
        if (col.hintLines.length) {
          cursor += 14;
          col.hintRule = cursor;
          cursor += 16;
          col.hintBase = cursor;
          cursor += col.hintLines.length * 30;
        }
        col.bottom = cursor;
      });
      const centers = [pad + colW / 2, pad + colW + gapX + colW / 2];
      ops.push((c) => {
        cols.forEach((col, i) => {
          const cx = centers[i];
          c.textAlign = "center";
          c.textBaseline = "alphabetic";
          c.fillStyle = SHOT.moss;
          c.font = "600 30px " + SHOT.serif;
          c.fillText(col.role, cx, roleTop + 30);
          c.fillStyle = SHOT.soft;
          c.font = "400 22px " + SHOT.serif;
          col.noteLines.forEach((line, li) => {
            c.fillText(line, cx, noteTop + 22 + li * 30);
          });
          drawFigure(c, col.views, cx, figTop, box);
          c.textAlign = "center";
          c.fillStyle = SHOT.ink;
          c.font = "600 30px " + SHOT.serif;
          col.nameLines.forEach((line, li) => {
            c.fillText(line, cx, col.nameBase + 30 + li * 40);
          });
          c.fillStyle = SHOT.soft;
          c.font = "400 24px " + SHOT.serif;
          c.fillText(col.hex.fullName, cx, col.fullBase + 24);
          c.fillStyle = SHOT.ink;
          c.font = "400 19px " + SHOT.serif;
          col.judgeLines.forEach((line, li) => {
            c.fillText(line, cx, col.judgeBase + 19 + li * 28);
          });
          if (!col.hintLines.length) return;
          c.save();
          c.strokeStyle = SHOT.line;
          c.lineWidth = 1.5;
          c.setLineDash([3, 4]);
          c.beginPath();
          c.moveTo(cx - textW / 2, col.hintRule);
          c.lineTo(cx + textW / 2, col.hintRule);
          c.stroke();
          c.restore();
          c.textAlign = "center";
          c.fillStyle = SHOT.soft;
          c.font = "400 20px " + SHOT.serif;
          col.hintLines.forEach((line, li) => {
            c.fillText(line, cx, col.hintBase + 20 + li * 30);
          });
        });
      });
      y = Math.max(left.bottom, right.bottom);
    };

    // 問題
    y = pad - 6;
    heading("所問", "");
    y += 14;
    qLines.forEach((line) => {
      const top = y;
      ops.push((c) => {
        c.textAlign = "left";
        c.fillStyle = question ? SHOT.ink : SHOT.soft;
        c.font = "600 30px " + SHOT.serif;
        c.fillText(line, pad, top + 30);
      });
      y += 46;
    });
    y += 22;
    rule(y);

    // 本卦與之卦並排，輔助文字在卦名下。
    y += 8;
    hexPair(
      { role: "本卦", note: "事情現狀", hex: cast.primary, views: cast.views, hint: primaryReadingText },
      { role: "之卦", note: "發展與結果趨勢", hex: cast.result, views: cast.resultViews, hint: resultReadingText }
    );
    y += 28;
    rule(y);

    const kicker = (text) => {
      const top = y;
      ops.push((c) => {
        c.textAlign = "left";
        c.fillStyle = SHOT.moss;
        c.font = "600 24px " + SHOT.serif;
        c.fillText(text, pad, top + 24);
      });
      y += 32;
    };
    const lineHeading = (primary, hexName, lineLabel) => {
      const top = y;
      const parts = [
        { text: hexName, mark: true },
        { text: "變爻", mark: false },
        { text: lineLabel, mark: true },
      ];
      const gap = 16;
      ops.push((c) => {
        c.textAlign = "left";
        c.textBaseline = "alphabetic";
        let x = pad;
        parts.forEach((part, i) => {
          if (i) x += gap;
          c.fillStyle = part.mark ? (primary ? SHOT.primaryText : SHOT.resultText) : SHOT.soft;
          c.font = (part.mark ? "600 28px " : "400 28px ") + SHOT.serif;
          c.fillText(part.text, x, top + 28);
          x += c.measureText(part.text).width;
        });
      });
      y += 44;
    };
    const roleCaption = (text) => {
      const top = y;
      ops.push((c) => {
        c.save();
        c.textAlign = "center";
        c.textBaseline = "alphabetic";
        c.fillStyle = SHOT.soft;
        c.font = "400 26px " + SHOT.serif;
        if ("letterSpacing" in c) c.letterSpacing = "0.12em";
        c.fillText(text, W / 2, top + 26);
        c.restore();
      });
      y += 34;
    };
    const openLineBox = () => {
      const wash = { top: y, bottom: y };
      ops.push((c) => {
        const h = wash.bottom - wash.top;
        if (h <= 0) return;
        const x = pad - 10;
        const w = inner + 20;
        const r = 16;
        c.beginPath();
        c.moveTo(x + r, wash.top);
        c.arcTo(x + w, wash.top, x + w, wash.top + h, r);
        c.arcTo(x + w, wash.top + h, x, wash.top + h, r);
        c.arcTo(x, wash.top + h, x, wash.top, r);
        c.arcTo(x, wash.top, x + w, wash.top, r);
        c.closePath();
        c.fillStyle = SHOT.block;
        c.fill();
        c.strokeStyle = SHOT.line;
        c.lineWidth = 1.5;
        c.stroke();
      });
      return wash;
    };
    const classicalLines = (lines, color, barColor) => {
      if (!lines.length) return;
      y += 10;
      lines.forEach((line) => {
        const lt = y;
        ops.push((c) => {
          c.fillStyle = barColor;
          c.fillRect(pad, lt + 4, 4, 26);
          c.textAlign = "left";
          c.fillStyle = color;
          c.font = "600 28px " + SHOT.serif;
          c.fillText(line, pad + 26, lt + 26);
        });
        y += 40;
      });
    };
    const vernacularBlock = (lines) => {
      if (!lines || !lines.length) return;
      y += 14;
      kicker("白話");
      lines.forEach((line) => {
        const lt = y;
        ops.push((c) => {
          c.textAlign = "left";
          c.fillStyle = SHOT.soft;
          c.font = "400 28px " + SHOT.serif;
          c.fillText(line, pad, lt + 28);
        });
        y += 40;
      });
    };

    // 變爻：本卦、之卦分框。框外居中標示本卦／之卦，框內左對齊卦名與爻名。
    y += 30;
    heading("變爻", "關鍵轉折 · 最重要的答案");
    y += 18;
    lineItems.forEach((item, idx) => {
      if (idx > 0) y += 18;
      roleCaption("本卦");
      y += 8;
      const wash = openLineBox();
      y += 18;
      lineHeading(true, cast.primary.fullName, item.label);
      classicalLines(item.lines, SHOT.primaryText, SHOT.primaryBar);
      vernacularBlock(item.vernLines);
      y += 16;
      wash.bottom = y;
      if (!item.resultLabel && !item.resultText) return;
      y += 20;
      roleCaption("之卦");
      y += 8;
      const resultWash = openLineBox();
      y += 18;
      lineHeading(false, cast.result.fullName, item.resultLabel);
      classicalLines(item.resultLines, SHOT.resultText, SHOT.resultBar);
      vernacularBlock(item.resultVernLines);
      y += 16;
      resultWash.bottom = y;
    });
    // 判斷只依本卦變爻，放在變爻內容之外，與之卦隔開一段空隙。
    if (judgment) {
      y += 56;
      const boxTop = y;
      const boxH = 18 + 30 + verdictLines.length * 40 + (trendLines.length ? 10 + trendLines.length * 40 : 0) + 16;
      ops.push((c) => {
        c.fillStyle = SHOT.verdictBg;
        c.strokeStyle = SHOT.line;
        c.lineWidth = 1.5;
        const r = 14;
        const x = pad;
        const w = inner;
        c.beginPath();
        c.moveTo(x + r, boxTop);
        c.arcTo(x + w, boxTop, x + w, boxTop + boxH, r);
        c.arcTo(x + w, boxTop + boxH, x, boxTop + boxH, r);
        c.arcTo(x, boxTop + boxH, x, boxTop, r);
        c.arcTo(x, boxTop, x + w, boxTop, r);
        c.closePath();
        c.fill();
        c.beginPath();
        c.moveTo(x + r, boxTop);
        c.arcTo(x + w, boxTop, x + w, boxTop + boxH, r);
        c.arcTo(x + w, boxTop + boxH, x, boxTop + boxH, r);
        c.arcTo(x, boxTop + boxH, x, boxTop, r);
        c.arcTo(x, boxTop, x + w, boxTop, r);
        c.closePath();
        c.stroke();
      });
      y += 18;
      const kt = y;
      ops.push((c) => {
        c.textAlign = "left";
        c.fillStyle = SHOT.moss;
        c.font = "600 24px " + SHOT.serif;
        c.fillText("判斷", pad + 22, kt + 24);
        const labelW = c.measureText("判斷").width;
        c.fillStyle = SHOT.soft;
        c.font = "400 22px " + SHOT.serif;
        c.fillText("依本卦變爻", pad + 22 + labelW + 18, kt + 23);
      });
      y += 30;
      verdictLines.forEach((line) => {
        const lt = y;
        ops.push((c) => {
          c.textAlign = "left";
          c.fillStyle = SHOT.ink;
          c.font = "600 27px " + SHOT.serif;
          c.fillText(line, pad + 22, lt + 29);
        });
        y += 40;
      });
      if (trendLines.length) {
        y += 10;
        trendLines.forEach((line) => {
          const lt = y;
          ops.push((c) => {
            c.textAlign = "left";
            c.fillStyle = SHOT.soft;
            c.font = "400 27px " + SHOT.serif;
            c.fillText(line, pad + 22, lt + 29);
          });
          y += 40;
        });
      }
      y += 16;
    }
    y += pad;

    const H = Math.ceil(y);
    canvas.width = W * scale;
    canvas.height = H * scale;
    ctx.scale(scale, scale);
    ctx.fillStyle = SHOT.paper;
    ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = "alphabetic";
    ops.forEach((op) => op(ctx));

    return new Promise((resolve, reject) => {
      if (canvas.toBlob) {
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob failed"))), "image/png");
      } else {
        reject(new Error("toBlob unsupported"));
      }
    });
  }

  function shotFileName() {
    const d = new Date();
    const two = (n) => String(n).padStart(2, "0");
    return "起卦-" + d.getFullYear() + two(d.getMonth() + 1) + two(d.getDate()) + "-" + two(d.getHours()) + two(d.getMinutes()) + ".png";
  }

  let shotUrl = null;
  let shotBlob = null;

  function clipboardImageSupported() {
    return !!(navigator.clipboard
      && typeof navigator.clipboard.write === "function"
      && typeof ClipboardItem !== "undefined");
  }

  function copyStatusMessage(err) {
    const name = err && err.name;
    if (!clipboardImageSupported() || (err && err.code === "unsupported") || name === "DataError" || name === "NotSupportedError") {
      return "此瀏覽器未能拷貝圖片，請下載或長按儲存。";
    }
    return "未能拷貝圖片，請下載或長按儲存。";
  }

  // Only image/png. An extra text/html <img> is what makes WhatsApp paste two pictures.
  function writeShotPng(blobOrPromise) {
    const isPromise = blobOrPromise && typeof blobOrPromise.then === "function";
    const pngPromise = (isPromise ? blobOrPromise : Promise.resolve(blobOrPromise)).then((blob) => (
      blob && blob.type === "image/png" ? blob : new Blob([blob], { type: "image/png" })
    ));
    try {
      return navigator.clipboard.write([
        new ClipboardItem({ "image/png": pngPromise }),
      ]);
    } catch (err) {
      if (isPromise) throw err;
      const png = blobOrPromise && blobOrPromise.type === "image/png"
        ? blobOrPromise
        : new Blob([blobOrPromise], { type: "image/png" });
      return navigator.clipboard.write([
        new ClipboardItem({ "image/png": png }),
      ]);
    }
  }

  function showCopyStatus(overlay, text) {
    const statusEl = overlay.querySelector("#shot-copy-status");
    statusEl.textContent = text;
    statusEl.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
  }

  function copyShotToClipboard(overlay) {
    if (!shotBlob) {
      showCopyStatus(overlay, "未能拷貝圖片，請下載或長按儲存。");
      return;
    }
    if (!clipboardImageSupported()) {
      showCopyStatus(overlay, copyStatusMessage({ code: "unsupported" }));
      return;
    }
    let pending;
    try {
      pending = writeShotPng(shotBlob);
    } catch (err) {
      console.error(err);
      showCopyStatus(overlay, copyStatusMessage(err));
      return;
    }
    pending.then(() => {
      showCopyStatus(overlay, "已拷貝圖片");
    }).catch((err) => {
      console.error(err);
      showCopyStatus(overlay, copyStatusMessage(err));
    });
  }

  function showShotFallback(blob) {
    let overlay = document.getElementById("shot-overlay");
    if (!overlay) {
      overlay = el("div", { class: "shot-overlay", id: "shot-overlay", role: "dialog", "aria-modal": "true", "aria-label": "截圖" }, [
        el("div", { class: "shot-dialog" }, [
          el("p", { class: "shot-hint", text: "長按圖片即可儲存。" }),
          el("img", { id: "shot-img", alt: "起卦截圖" }),
          el("button", { class: "shot-copy", id: "shot-copy", type: "button", text: "拷貝圖片" }),
          el("p", { class: "shot-copy-status", id: "shot-copy-status", role: "status" }),
          el("div", { class: "shot-actions" }, [
            el("a", { class: "shot-download", id: "shot-download", download: "起卦.png", text: "下載圖片" }),
            el("button", { class: "shot-close", id: "shot-close", type: "button", text: "關閉" }),
          ]),
        ]),
      ]);
      overlay.addEventListener("click", (event) => {
        if (event.target === overlay || event.target.id === "shot-close") overlay.hidden = true;
      });
      overlay.querySelector("#shot-copy").addEventListener("click", () => {
        copyShotToClipboard(overlay);
      });
      document.body.append(overlay);
    }
    if (shotUrl) URL.revokeObjectURL(shotUrl);
    shotBlob = blob && blob.type === "image/png" ? blob : new Blob([blob], { type: "image/png" });
    shotUrl = URL.createObjectURL(shotBlob);
    overlay.querySelector("#shot-img").src = shotUrl;
    const link = overlay.querySelector("#shot-download");
    link.href = shotUrl;
    link.download = shotFileName();
    overlay.querySelector("#shot-copy-status").textContent = "";
    overlay.hidden = false;
  }

  async function deliverShot(blob, note) {
    const file = new File([blob], shotFileName(), { type: "image/png" });
    let canShare = false;
    try {
      canShare = !!(navigator.share && navigator.canShare && navigator.canShare({ files: [file] }));
    } catch (err) {
      canShare = false;
    }
    if (canShare) {
      try {
        await navigator.share({ files: [file], title: "起卦" });
        note.textContent = "";
        return;
      } catch (err) {
        if (err && err.name === "AbortError") {
          note.textContent = "";
          return;
        }
        /* share failed: fall back to showing the image */
      }
    }
    showShotFallback(blob);
    note.textContent = "";
  }

  function loadHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (err) {
      return [];
    }
  }

  function saveHistory(cast) {
    const item = {
      t: Date.now(),
      values: cast.values,
      coins: cast.coins,
      primary: cast.primary.number,
      result: cast.result.number,
      n: cast.changing.length,
    };
    const list = [item].concat(loadHistory()).slice(0, 8);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
    } catch (err) {
      /* private mode */
    }
    paintHistory();
  }

  function paintHistory() {
    const panel = document.getElementById("history-panel");
    // Older records with zero or several changing lines are no longer opened.
    const list = loadHistory().filter((item) => item && IChing.hasSingleChange(item.values));
    historyBox.replaceChildren();
    if (!list.length) {
      panel.hidden = true;
      return;
    }
    panel.hidden = false;
    const ul = el("ul");
    list.forEach((item) => {
      const primary = IChing.byNumber.get(item.primary);
      const result = IChing.byNumber.get(item.result);
      const when = new Date(item.t).toLocaleString("zh-HK", { hour12: false });
      const name = primary.name + "之" + result.name;
      const button = el("button", { type: "button", text: name + " · " + when });
      button.addEventListener("click", () => {
        if (!IChing.hasSingleChange(item.values)) return;
        let coins = item.coins;
        try {
          if (coins) IChing.buildCast(item.values, coins);
        } catch (err) {
          coins = null;
        }
        const cast = IChing.buildCast(item.values, coins);
        render(cast);
        castButton.textContent = "再起一卦";
        results.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      });
      ul.append(el("li", {}, [button]));
    });
    historyBox.append(ul);
  }

  function progressBoard(values) {
    const labels = ["初", "二", "三", "四", "五", "上"];
    const rows = [];
    for (let i = 5; i >= 0; i -= 1) {
      if (i >= values.length) {
        rows.push(el("div", { class: "yao" }, [
          el("p", { class: "pos", text: labels[i] }),
          el("span", { class: "bar pending" }),
          el("p", { class: "mark", text: "" }),
        ]));
      } else {
        const value = values[i];
        const yang = value === 7 || value === 9;
        const changing = value === 6 || value === 9;
        const bar = yang
          ? el("span", { class: "bar" })
          : el("span", { class: "bar broken" }, [el("i"), el("i")]);
        rows.push(el("div", { class: changing ? "yao changing" : "yao" }, [
          el("p", { class: "pos", text: labels[i] }),
          bar,
          el("p", { class: "mark", text: value === 6 ? "○" : value === 9 ? "×" : "" }),
        ]));
      }
    }
    results.hidden = false;
    results.replaceChildren(el("section", { class: "panel" }, [
      el("h2", { text: "起卦中" }),
      el("p", { class: "lead", text: "自初爻向上。赤色為變爻。" }),
      el("div", { class: "figure" }, rows),
    ]));
  }

  async function cast() {
    castButton.disabled = true;
    status.textContent = "自初爻而起…";
    const finalCast = IChing.singleChangeCast();
    const values = [];
    for (let i = 0; i < 6; i += 1) {
      values.push(finalCast.values[i]);
      progressBoard(values);
      status.textContent = "已得" + ["初爻", "二爻", "三爻", "四爻", "五爻", "上爻"][i] + "：" + values[i];
      if (!reduced) await sleep(320);
    }
    const castResult = IChing.buildCast(finalCast.values, finalCast.coins);
    render(castResult);
    saveHistory(castResult);
    castButton.disabled = false;
    castButton.textContent = "再起一卦";
    results.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }

  castButton.addEventListener("click", () => {
    cast().catch((err) => {
      status.textContent = "起卦未能完成。";
      castButton.disabled = false;
      console.error(err);
    });
  });

  paintHistory();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }

  const preset = new URLSearchParams(location.search).get("lines");
  if (preset) {
    const values = preset.split(",").map((part) => Number(part.trim()));
    if (IChing.hasSingleChange(values)) {
      render(IChing.buildCast(values, null));
      castButton.textContent = "再起一卦";
    }
  }
})();
