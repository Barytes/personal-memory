const $ = (s) => document.querySelector(s),
  paths = {
    pen: "M4 20l4-1L21 6l-3-3L5 16zM15 6l3 3",
    plus: "M5 12H19M12 5V19",
    bars: "M3 8H21M3 16H15",
    folder:
      "M3 6a1.5 1.5 0 011.5-1.5H10l2.5 3h7A1.5 1.5 0 0121 9v9a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 18z",
    mic: "M8.5 6a3.5 3.5 0 017 0v6a3.5 3.5 0 01-7 0zM5 11v1a7 7 0 0014 0v-1M12 19v3",
    close: "M6 6l12 12M18 6L6 18",
    check: "M4 12l5 5 11-11",
    play: "M8 5L19 12 8 19z",
    pause: "M8 6v12M16 6v12",
    img: "M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2zM3 16l5-5 5 5 3-3 5 5M16 8h.1",
    link: "M9 15l6-6M9 10l-4 4a4 4 0 005 6l4-4M10 8l4-4a4 4 0 016 6l-4 4",
    file: "M5 2h9l5 5v15H5zM14 2v6h5M8 13h8M8 17h5",
    down: "M6 9l6 6 6-6",
    clock: "M12 3a9 9 0 100 18 9 9 0 000-18M12 7v5l4 2",
    up: "M12 20V4M5 11l7-7 7 7",
    back: "M19 12H4M11 5l-7 7 7 7",
  };
function icon(k, s = 21) {
  return (
    '<svg width="' +
    s +
    '" height="' +
    s +
    '" viewBox="0 0 24 24" fill="' +
    (k == "play" ? "currentColor" : "none") +
    '" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    paths[k] +
    '"/></svg>'
  );
}
const art =
  '<svg width="82" height="82" viewBox="0 0 100 100"><defs><linearGradient id="d" x2=".25" y2="1"><stop stop-color="#7993b6"/><stop offset=".47" stop-color="#f0ada0"/><stop offset=".65" stop-color="#fad8ad"/><stop offset="1" stop-color="#7b819a"/></linearGradient><filter id="grain"><feTurbulence baseFrequency=".88" numOctaves="3"/></filter></defs><rect width="100" height="100" fill="url(#d)"/><circle cx="62" cy="45" r="7" fill="#fff5cb"/><path d="M0 34l17 9 8-1 29 12 46-8v13H0" fill="#595676"/><path d="M0 48l34 6 14 5H0M20 59l52-7 28-9v17" fill="#34334b"/><path d="M0 87q38-2 57 13H0M0 0h8l1 24L24 4 15 24 6 31 4 95H0" fill="#242334"/><path d="M59 62h8m-10 2h13m-11 3h6m-8 3h10m-7 3h6m-10 6h7" stroke="#ffe5c2"/><rect width="100" height="100" filter="url(#grain)" opacity=".24"/></svg>';
const wave = (n = 73) =>
  '<span class="wave">' +
  Array.from(
    { length: n },
    (_, i) =>
      '<i style="height:' +
      Math.round(
        9 +
          88 *
            Math.abs(
              Math.cos(8 * i) * Math.cos(1.6 * i) * Math.sin(0.18 * i + 0.3),
            ),
      ) +
      '%"></i>',
  ).join("") +
  "</span>";
const audio = (d) =>
  '<div class="audio" onclick="event.stopPropagation();play(this)"><b>' +
  icon("play", 17) +
  "</b>" +
  wave() +
  '<small class="num">' +
  d +
  "</small></div>";
let notes = [
    [
      "17:42",
      "<p>散步回来，决定把每天最喜欢的十分钟留给自己。今天是坐在湖边等天慢慢暗下来。</p>",
    ],
    ["15:08", audio("01:23")],
    [
      "09:26",
      '<p>如果只试一周，我想先做什么？</p><div class="tag">' +
        icon("file", 15) +
        "微小实验.pdf</div>",
    ],
  ],
  past = [
    "18:16",
    '<div class="line"><p>绕远路回家，刚好赶上了最后一点晚霞。</p>' +
      art +
      "</div>",
  ],
  variant = 0,
  home = 0,
  tick = null,
  secs = 0,
  draft = "",
  add = "",
  note = "",
  parts = [];
function play(e) {
  if (!e.dataset.old) e.dataset.old = e.lastChild.textContent;
  let s = e.classList.toggle("playing");
  e.firstChild.innerHTML = icon(s ? "pause" : "play", 17);
  e.lastChild.textContent = s ? "模拟" : e.dataset.old || "01:23";
}
$("#bars").innerHTML = icon("bars", 23);
$("#folder").innerHTML = icon("folder", 21) + '<span class="extra">文件</span>';
function entry([t, v], i) {
  return (
    '<button class="entry" onclick="detail(' +
    i +
    ')"><time>' +
    t +
    "</time>" +
    v +
    "</button>"
  );
}
function change(v) {
  if (tick) {
    hide();
    return;
  }
  variant = v;
  home = v;
  clearInterval(tick);
  tick = null;
  hide();
  show();
}
function show() {
  let start = home == 1;
  $("#view").innerHTML = start
    ? '<div class="empty"><img src="assets/flight.svg" alt=""><h1>此刻，想记下什么？</h1><small>12 月 30 日　星期三</small></div>'
    : '<div class="sheet"><div class="spread"><h1>今天</h1><small>12 月 30 日　周三</small></div>' +
      notes.map(entry).join("") +
      '<div class="day spread"><h2>昨天</h2><small>12 月 29 日</small></div>' +
      entry(past, -1) +
      "</div>";
  $("#view").scrollTop = 0;
  bar();
}
function bar() {
  let b = $("#bottom");
  b.classList.remove("focus");
  b.innerHTML =
    (note ? '<div class="toast">' + note + "</div>" : "") +
    (variant
      ? '<button class="peek" onclick="home=1-home;show()">' +
        icon(home ? "clock" : "plus", 16) +
        (home ? "今天的记录 · " + notes.length : "新记录") +
        "</button>"
      : "") +
    '<div class="dock"><button aria-label="添加" onclick="attach()">' +
    icon("plus", 23) +
    '</button><textarea rows="1" aria-label="记录文字" placeholder="记下这一刻…" oninput="draft=this.value;update()" onfocus="expand()" ></textarea><button id="extraMic" class="closed" aria-label="追加录音" onclick="record()">' +
    icon("mic") +
    '</button><button id="go" class="solid"></button></div>';
  $(".dock textarea").value = draft;
  update();
  if (draft || add) expand();
  if (parts.length) {
    $(".dock").insertAdjacentHTML(
      "afterbegin",
      '<div class="tray">' +
        parts
          .map(
            (x, i) =>
              '<button aria-label="移除附件 ' +
              (i + 1) +
              '" onclick="removePart(' +
              i +
              ')">' +
              x +
              icon("close", 14) +
              "</button>",
          )
          .join("") +
        "</div>",
    );
  }
}
function expand() {
  $("#bottom").classList.add("focus");
}
function update() {
  let g = $("#go"),
    typing = draft.trim() || add;
  $("#extraMic").classList.toggle("closed", !typing);
  g.innerHTML = icon(typing ? "up" : "mic");
  g.ariaLabel = typing ? "保存" : "录音";
  g.onclick = typing ? save : record;
}
function escapeHtml(v) {
  let e = document.createElement("div");
  e.textContent = v;
  return e.innerHTML;
}
function save() {
  if (!draft.trim() && !add) return;
  notes.unshift([
    "刚刚",
    (draft ? "<p>" + escapeHtml(draft) + "</p>" : "") + add,
  ]);
  draft = add = "";
  parts = [];
  home = 0;
  note = "预览已添加 · 刷新重置";
  show();
  setTimeout(() => {
    note = "";
    $(".toast")?.remove();
  }, 1900);
}
function record() {
  secs = 0;
  $("#bottom").classList.remove("focus");
  $("#bottom").innerHTML =
    '<div class="rstate">正在录音 · 模拟</div><div class="dock listening"><button aria-label="取消" onclick="end(false)">' +
    icon("close") +
    '</button><span class="num" id="clock">00:00</span>' +
    wave(44) +
    '<button class="solid" aria-label="结束并保存" onclick="end(true)">' +
    icon("check") +
    "</button></div>";
  tick = setInterval(() => {
    $("#clock").textContent = new Date(++secs * 1000)
      .toISOString()
      .slice(14, 19);
  }, 1000);
}
function end(ok) {
  clearInterval(tick);
  tick = null;
  if (ok) {
    add += audio($("#clock").textContent);
    save();
  } else bar();
}
function modal(t, x) {
  $("#mask").classList.remove("closed");
  $("#content").innerHTML =
    '<div class="spread"><h2>' +
    t +
    '</h2><button class="x" aria-label="关闭" onclick="hide()">' +
    icon("close", 17) +
    "</button></div>" +
    x;
}
function hide() {
  $("#mask").classList.add("closed");
}
function row(i, t, fn) {
  return (
    '<button class="entry" onclick="' + fn + '">' + icon(i) + t + "</button>"
  );
}
function menu() {
  modal(
    "Memory",
    row("clock", "时间线", "change(0)") +
      row("pen", "专注记录", "change(1)") +
      row("folder", "个人空间", "files()") +
      '<br><small>设计演示 · 使用虚构材料。不会录音或上传文件，刷新页面后清空。</small><br><a href="guide.html">视觉规范 ↗</a>',
  );
}
function attach() {
  modal(
    "添加到记录",
    row("img", "照片", "sample(0)") +
      row("file", "文件", "sample(1)") +
      row("link", "链接", "sample(2)") +
      "<small>仅添加示例素材</small>",
  );
}
function sample(i) {
  hide();
  parts.push(
    [
      art,
      '<div class="tag">' + icon("file", 15) + "微小实验.pdf</div>",
      '<div class="tag">' + icon("link", 15) + "example.com</div>",
    ][i],
  );
  add = parts.join("");
  bar();
}
function removePart(i) {
  parts.splice(i, 1);
  add = parts.join("");
  bar();
}
function files() {
  modal(
    "个人空间",
    "<small>contexts　/　records　/　2026-12</small>" +
      notes
        .map((n, i) => row("folder", "30 日　" + n[0], "detail(" + i + ")"))
        .join("") +
      row("folder", "29 日　18:16", "detail(-1)"),
  );
}
function detail(i) {
  let n = i < 0 ? past : notes[i];
  modal((i < 0 ? "昨天　" : "今天　") + n[0], n[1]);
}
document.addEventListener("keydown", (e) => {
  if (e.key == "Escape") hide();
});
$("#view").onclick = () => {
  if (!draft && !add) $("#bottom").classList.remove("focus");
};
change(location.hash == "#capture" ? 1 : 0);
