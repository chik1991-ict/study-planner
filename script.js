const dateTitle = document.getElementById("dateTitle");
const prevDate = document.getElementById("prevDate");
const nextDate = document.getElementById("nextDate");
const taskList = document.getElementById("taskList");
const examList = document.getElementById("examList");
const syncStatus = document.getElementById("syncStatus");
const timerDisplay = document.getElementById("timerDisplay");
const timerButton = document.getElementById("timerButton");
const timerButtonIcon = document.getElementById("timerButtonIcon");
const timerButtonText = document.getElementById("timerButtonText");
const modal = document.getElementById("taskModal");
const examModal = document.getElementById("examModal");
const bookModal = document.getElementById("bookModal");
const bookList = document.getElementById("bookList");
const wbsList = document.getElementById("wbsList");
const wbsModal = document.getElementById("wbsModal");
const deleteAccountModal = document.getElementById("deleteAccountModal");
const deleteAccountForm = document.getElementById("deleteAccountForm");
const deleteAccountPhrase = document.getElementById("deleteAccountPhrase");
const deleteAccountTotp = document.getElementById("deleteAccountTotp");
const deleteAccountMessage = document.getElementById("deleteAccountMessage");
const confirmDeleteAccount = document.getElementById("confirmDeleteAccount");
const cancelDeleteAccount = document.getElementById("cancelDeleteAccount");
const closeDeleteAccount = document.getElementById("closeDeleteAccount");
const handwritingCanvas = document.getElementById("handwritingCanvas");
const handwritingContext = handwritingCanvas.getContext("2d");
const handwritingNoteList = document.getElementById("handwritingNoteList");
const handwritingTitleInput = document.getElementById("handwritingTitleInput");
const handwritingThicknessInput = document.getElementById("handwritingThickness");
const handwritingThicknessValue = document.getElementById("handwritingThicknessValue");
const localPlanStorageKey = "studyflow-local-demo-plan";
const localPlanLabels = {
  free: "Freeプラン",
  plus_monthly: "Plus（月額・デモ）",
  plus_yearly: "Plus（年額・デモ）",
};
const weekdays = ["日", "月", "火", "水", "木", "金", "土"];
const subjects = ["数学", "英語", "物理", "化学"];
const subjectClasses = { 数学: "math", 英語: "english", 物理: "physics", 化学: "chemistry" };
const examTypeLabels = { school: "学校", mock: "模試", other: "その他" };

let currentDate = new Date();
let currentUser = null;
let tasks = [];
let exams = [];
let books = [];
let wbsItems = [];
let sessions = [];
let handwrittenNotes = [];
let activeHandwrittenNoteId = null;
let handwritingStrokes = [];
let activeHandwritingStroke = null;
let handwritingTool = "pen";
let handwritingColor = "#20202a";
let handwritingThickness = 4;
let handwritingDirty = false;
let handwritingPointCount = 0;
let handwritingScale = 1;
let handwritingTableAvailable = true;
let localBillingPlan = "free";
let localBillingStorageError = null;
let weeklyGoalMinutes = 1200;
let timerRemainingMs = 25 * 60 * 1000;
let timerId = null;
let timerEndsAt = 0;
let focusStartedAt = 0;
let focusSubject = null;
let loadedUserId = null;
let realtimeChannel = null;

try {
  const savedPlan = window.localStorage.getItem(localPlanStorageKey);
  if (savedPlan) {
    if (Object.prototype.hasOwnProperty.call(localPlanLabels, savedPlan)) {
      localBillingPlan = savedPlan;
    } else {
      localBillingStorageError = "保存されたデモプランを認識できません。Freeプランを選び直してください。";
    }
  }
} catch (error) {
  localBillingStorageError = error.message;
}

function localDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function renderDate() {
  dateTitle.textContent = `${currentDate.getFullYear()}年${currentDate.getMonth() + 1}月${currentDate.getDate()}日（${weekdays[currentDate.getDay()]}）`;
  document.getElementById("taskDate").value = localDateKey(currentDate);
  renderTasks();
}

function mondayOf(date) {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
}

function setSyncStatus(message, isError = false) {
  syncStatus.textContent = message;
  syncStatus.classList.toggle("error", isError);
}

function showAuthMessage(message, isError = false) {
  authMessage.textContent = message;
  authMessage.classList.toggle("error", isError);
}

function createEmptyState(message) {
  const empty = document.createElement("p");
  empty.className = "empty-state";
  empty.textContent = message;
  return empty;
}

function renderTasks() {
  const dayTasks = tasks.filter((task) => task.scheduled_for === localDateKey(currentDate));
  const doneCount = dayTasks.filter((task) => task.is_completed).length;
  document.getElementById("taskCount").textContent = `${doneCount} / ${dayTasks.length}`;
  taskList.replaceChildren();
  if (!dayTasks.length) {
    taskList.append(createEmptyState("この日のタスクはありません。「タスクを追加」から登録できます。"));
    return;
  }

  for (const task of dayTasks) {
    const card = document.createElement("article");
    card.className = `task-card${task.is_completed ? " done" : ""}`;
    card.dataset.id = task.id;
    card.dataset.subject = task.subject;

    const check = document.createElement("button");
    check.className = "check";
    check.type = "button";
    check.setAttribute("aria-label", task.is_completed ? "完了を取り消す" : "完了にする");

    const info = document.createElement("div");
    info.className = "task-info";
    const title = document.createElement("h3");
    title.textContent = task.title;
    const meta = document.createElement("div");
    meta.className = "meta";
    const dot = document.createElement("span");
    dot.className = `subject-dot ${subjectClasses[task.subject]}`;
    const subjectLabel = document.createElement("span");
    subjectLabel.textContent = task.subject;
    const separator = document.createElement("span");
    separator.textContent = "•";
    const minutes = document.createElement("span");
    minutes.textContent = `${task.estimated_minutes}分`;
    meta.append(dot, subjectLabel, separator, minutes);
    info.append(title, meta);

    const action = task.is_completed
      ? createTaskStatus("完了", "status done-status")
      : createTaskTimerButton();
    card.append(check, info, action);
    taskList.append(card);
  }
}

function createTaskStatus(label, className) {
  const status = document.createElement("span");
  status.className = className;
  status.textContent = label;
  return status;
}

function createTaskTimerButton() {
  const button = document.createElement("button");
  button.className = "play";
  button.type = "button";
  button.setAttribute("aria-label", "この科目のタイマーを開始");
  button.textContent = "▶";
  return button;
}

function renderExams() {
  examList.replaceChildren();
  if (!exams.length) {
    examList.append(createEmptyState("試験予定はありません。「＋」から登録できます。"));
    return;
  }
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const sortedExams = [...exams].sort((a, b) => a.exam_date.localeCompare(b.exam_date));

  for (const exam of sortedExams) {
    const examDate = new Date(`${exam.exam_date}T00:00:00`);
    const remaining = Math.round((examDate - todayStart) / 86400000);
    const remainingLabel = remaining < 0 ? "終了" : remaining === 0 ? "今日" : `残り ${remaining} 日`;
    const row = document.createElement("div");
    row.className = "exam-row";

    const dateBox = document.createElement("div");
    dateBox.className = "exam-date";
    const day = document.createElement("strong");
    day.textContent = String(examDate.getDate());
    const month = document.createElement("span");
    month.textContent = `${examDate.getMonth() + 1}月`;
    dateBox.append(day, month);

    const info = document.createElement("div");
    info.className = "exam-info";
    const title = document.createElement("h3");
    title.textContent = exam.title;
    const details = document.createElement("p");
    details.textContent = `${remainingLabel} • ${exam.duration_minutes}分`;
    info.append(title, details);

    const badge = document.createElement("span");
    badge.className = `exam-badge${exam.exam_type === "school" ? " school" : exam.exam_type === "other" ? " other" : ""}`;
    badge.textContent = examTypeLabels[exam.exam_type];
    row.append(dateBox, info, badge);
    examList.append(row);
  }
}

function renderBooks() {
  bookList.replaceChildren();
  if (!books.length) {
    bookList.append(createEmptyState("参考書はまだ登録されていません。「＋」から追加できます。"));
    return;
  }
  for (const book of books) {
    const row = document.createElement("article");
    row.className = "book-row";
    const info = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = book.title;
    const details = document.createElement("p");
    const detailParts = [book.author, book.subject, book.page_count ? `${book.page_count}ページ` : "", book.isbn || ""]
      .filter(Boolean);
    details.textContent = detailParts.join(" · ");
    info.append(title, details);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.dataset.bookId = book.id;
    remove.setAttribute("aria-label", `${book.title}を削除`);
    remove.textContent = "削除";
    row.append(info, remove);
    bookList.append(row);
  }
}

function getWbsTreeEntries() {
  const childrenByParent = new Map();
  for (const item of wbsItems) {
    const key = item.parent_id || "";
    if (!childrenByParent.has(key)) childrenByParent.set(key, []);
    childrenByParent.get(key).push(item);
  }
  for (const children of childrenByParent.values()) {
    children.sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at));
  }

  const entries = [];
  const visited = new Set();
  function visit(parentId, level, parentCode) {
    const children = childrenByParent.get(parentId || "") || [];
    children.forEach((item, index) => {
      if (visited.has(item.id)) return;
      visited.add(item.id);
      const code = parentCode ? `${parentCode}.${index + 1}` : String(index + 1);
      entries.push({ item, level, code });
      visit(item.id, level + 1, code);
    });
  }
  visit(null, 1, "");
  return entries;
}

function renderWbs() {
  wbsList.replaceChildren();
  const entries = getWbsTreeEntries();
  if (!entries.length) {
    wbsList.append(createEmptyState("WBS項目はまだありません。「＋」から追加できます。"));
    return;
  }
  for (const { item, level, code } of entries) {
    const row = document.createElement("article");
    row.className = "wbs-item";
    row.style.marginLeft = `${Math.min((level - 1) * 12, 60)}px`;

    const titleLine = document.createElement("div");
    titleLine.className = "wbs-title-line";
    const number = document.createElement("span");
    number.className = "wbs-code";
    number.textContent = code;
    const title = document.createElement("h3");
    title.textContent = item.title;
    titleLine.append(number, title);

    const progressLine = document.createElement("div");
    progressLine.className = "wbs-progress-line";
    const track = document.createElement("div");
    track.className = "wbs-progress-track";
    track.setAttribute("role", "progressbar");
    track.setAttribute("aria-label", `${item.title}の進捗`);
    track.setAttribute("aria-valuemin", "0");
    track.setAttribute("aria-valuemax", "100");
    track.setAttribute("aria-valuenow", String(item.progress_percent));
    const fill = document.createElement("span");
    fill.style.width = `${item.progress_percent}%`;
    track.append(fill);
    const progressInput = document.createElement("input");
    progressInput.className = "wbs-progress-input";
    progressInput.type = "number";
    progressInput.min = "0";
    progressInput.max = "100";
    progressInput.step = "1";
    progressInput.value = String(item.progress_percent);
    progressInput.dataset.wbsProgress = item.id;
    progressInput.setAttribute("aria-label", `${item.title}の進捗率（%）`);
    const saveProgress = document.createElement("button");
    saveProgress.type = "button";
    saveProgress.dataset.wbsSave = item.id;
    saveProgress.textContent = "更新";
    progressLine.append(track, progressInput, saveProgress);

    const actions = document.createElement("div");
    actions.className = "wbs-actions";
    if (level < 5) {
      const addChild = document.createElement("button");
      addChild.type = "button";
      addChild.dataset.wbsChild = item.id;
      addChild.textContent = "＋ 子項目";
      actions.append(addChild);
    }
    const remove = document.createElement("button");
    remove.type = "button";
    remove.dataset.wbsDelete = item.id;
    remove.textContent = "削除";
    actions.append(remove);
    row.append(titleLine, progressLine, actions);
    wbsList.append(row);
  }
}

function setHandwritingStatus(message, isError = false) {
  const status = document.getElementById("handwritingStatus");
  status.textContent = message;
  status.classList.toggle("error", isError);
}

function renderHandwrittenNotes() {
  handwritingNoteList.replaceChildren();
  if (!handwrittenNotes.length) {
    handwritingNoteList.append(createEmptyState("ノートはまだありません。「新規」から作成できます。"));
    return;
  }
  for (const note of handwrittenNotes) {
    const row = document.createElement("div");
    row.className = "handwriting-note-row";
    const select = document.createElement("button");
    select.type = "button";
    select.className = `handwriting-note-select${note.id === activeHandwrittenNoteId ? " active" : ""}`;
    select.dataset.handwritingSelect = note.id;
    select.textContent = note.title;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "handwriting-note-delete";
    remove.dataset.handwritingDelete = note.id;
    remove.setAttribute("aria-label", `${note.title}を削除`);
    remove.textContent = "削除";
    row.append(select, remove);
    handwritingNoteList.append(row);
  }
}

function updateHandwritingPointCount() {
  handwritingPointCount = handwritingStrokes.reduce((total, stroke) => total + stroke.points.length, 0);
}

function getHandwritingPoint(event) {
  const bounds = handwritingCanvas.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)),
    y: Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height)),
    pressure: event.pointerType === "mouse" ? 0.5 : Math.max(0.1, event.pressure || 0.5),
  };
}

function drawHandwritingSegment(stroke, from, to = from) {
  const width = handwritingCanvas.clientWidth;
  const height = handwritingCanvas.clientHeight;
  const pressure = (from.pressure + to.pressure) / 2;
  const lineWidth = stroke.thickness * (0.6 + pressure * 0.8);
  handwritingContext.save();
  handwritingContext.globalCompositeOperation = stroke.tool === "eraser" ? "destination-out" : "source-over";
  handwritingContext.strokeStyle = stroke.color;
  handwritingContext.fillStyle = stroke.color;
  handwritingContext.lineCap = "round";
  handwritingContext.lineJoin = "round";
  handwritingContext.lineWidth = lineWidth;
  if (from === to) {
    handwritingContext.beginPath();
    handwritingContext.arc(from.x * width, from.y * height, lineWidth / 2, 0, Math.PI * 2);
    handwritingContext.fill();
  } else {
    handwritingContext.beginPath();
    handwritingContext.moveTo(from.x * width, from.y * height);
    handwritingContext.lineTo(to.x * width, to.y * height);
    handwritingContext.stroke();
  }
  handwritingContext.restore();
}

function renderHandwritingCanvas() {
  const width = handwritingCanvas.clientWidth;
  const height = handwritingCanvas.clientHeight;
  handwritingContext.setTransform(handwritingScale, 0, 0, handwritingScale, 0, 0);
  handwritingContext.clearRect(0, 0, width, height);
  for (const stroke of handwritingStrokes) {
    if (!stroke.points.length) continue;
    drawHandwritingSegment(stroke, stroke.points[0]);
    for (let index = 1; index < stroke.points.length; index += 1) {
      drawHandwritingSegment(stroke, stroke.points[index - 1], stroke.points[index]);
    }
  }
}

function resizeHandwritingCanvas() {
  const bounds = handwritingCanvas.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  handwritingScale = Math.min(window.devicePixelRatio || 1, 2);
  handwritingCanvas.width = Math.round(bounds.width * handwritingScale);
  handwritingCanvas.height = Math.round(bounds.height * handwritingScale);
  renderHandwritingCanvas();
}

function markHandwritingChanged() {
  handwritingDirty = true;
  setHandwritingStatus("未保存の変更があります。保存して同期してください。");
}

function confirmDiscardHandwritingChanges() {
  return !handwritingDirty || window.confirm("保存されていない変更があります。破棄して続けますか？");
}

function resetHandwritingEditor() {
  activeHandwrittenNoteId = null;
  handwritingStrokes = [];
  activeHandwritingStroke = null;
  handwritingTitleInput.value = "";
  handwritingDirty = false;
  updateHandwritingPointCount();
  renderHandwrittenNotes();
  renderHandwritingCanvas();
}

function validateHandwritingStrokes(value) {
  if (!Array.isArray(value) || value.length > 5000) {
    throw new Error("ノートの描画データが正しい形式ではありません。");
  }
  let totalPoints = 0;
  const strokes = value.map((stroke) => {
    if (!stroke || !["pen", "eraser"].includes(stroke.tool) || !Array.isArray(stroke.points)) {
      throw new Error("ノートの描画データが正しい形式ではありません。");
    }
    if (stroke.tool === "pen" && !/^#[0-9a-f]{6}$/i.test(stroke.color)) {
      throw new Error("ノートの色データが正しい形式ではありません。");
    }
    const thickness = stroke.thickness === undefined ? 4 : stroke.thickness;
    if (!Number.isFinite(thickness) || thickness < 1 || thickness > 12) {
      throw new Error("ノートのペン太さデータが正しい形式ではありません。");
    }
    totalPoints += stroke.points.length;
    if (totalPoints > 20000) throw new Error("このノートの描画量が上限を超えています。");
    const points = stroke.points.map((point) => {
      if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y) || !Number.isFinite(point.pressure)
        || point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1
        || point.pressure < 0 || point.pressure > 1) {
        throw new Error("ノートの座標データが正しい形式ではありません。");
      }
      return { x: point.x, y: point.y, pressure: point.pressure };
    });
    const color = /^#[0-9a-f]{6}$/i.test(stroke.color) ? stroke.color : "#20202a";
    return { tool: stroke.tool, color, thickness, points };
  });
  return strokes;
}

async function refreshHandwrittenNotes() {
  if (!authClient || !currentUser) return;
  const userId = currentUser.id;
  const { data, error } = await authClient.from("study_handwritten_notes")
    .select("id,title,updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  if (error) {
    if (["42P01", "PGRST205"].includes(error.code)) handwritingTableAvailable = false;
    throw error;
  }
  handwritingTableAvailable = true;
  if (currentUser?.id !== userId) return;
  handwrittenNotes = data;
  renderHandwrittenNotes();
}

async function openHandwrittenNote(noteId) {
  if (!confirmDiscardHandwritingChanges()) return;
  const { data, error } = await authClient.from("study_handwritten_notes")
    .select("id,title,strokes")
    .eq("id", noteId)
    .eq("user_id", currentUser.id)
    .single();
  if (error) throw error;
  handwritingStrokes = validateHandwritingStrokes(data.strokes);
  activeHandwrittenNoteId = data.id;
  handwritingTitleInput.value = data.title;
  handwritingDirty = false;
  activeHandwritingStroke = null;
  updateHandwritingPointCount();
  renderHandwrittenNotes();
  resizeHandwritingCanvas();
  setHandwritingStatus("ノートを開きました。");
}

async function saveHandwrittenNote() {
  if (!currentUser || !authClient) throw new Error("ログイン後にノートを保存できます。");
  if (handwritingPointCount > 20000) throw new Error("このノートの描画量が上限を超えています。");
  const userId = currentUser.id;
  const title = handwritingTitleInput.value.trim() || "無題のノート";
  const note = {
    title,
    strokes: handwritingStrokes,
    updated_at: new Date().toISOString(),
  };
  const result = activeHandwrittenNoteId
    ? await authClient.from("study_handwritten_notes").update(note)
      .eq("id", activeHandwrittenNoteId).eq("user_id", userId)
      .select("id,title,updated_at").single()
    : await authClient.from("study_handwritten_notes").insert({ ...note, user_id: userId })
      .select("id,title,updated_at").single();
  if (result.error) throw result.error;
  if (currentUser?.id !== userId) return;
  activeHandwrittenNoteId = result.data.id;
  handwritingTitleInput.value = result.data.title;
  handwritingDirty = false;
  try {
    await refreshHandwrittenNotes();
  } catch (error) {
    setHandwritingStatus(`ノートは保存しましたが一覧を更新できませんでした: ${error.message}`, true);
    return;
  }
  setHandwritingStatus("ノートを保存してアカウントに同期しました。");
}

function populateWbsParents(selectedParentId = "") {
  const parentSelect = document.getElementById("wbsParent");
  parentSelect.replaceChildren(new Option("親なし（最上位）", ""));
  for (const { item, level, code } of getWbsTreeEntries()) {
    const option = new Option(`${code} — ${item.title}`, item.id);
    option.disabled = level >= 5;
    parentSelect.append(option);
  }
  parentSelect.value = selectedParentId;
}

function renderProgress() {
  const totalMinutes = sessions.reduce((sum, session) => sum + session.duration_minutes, 0);
  const attainment = weeklyGoalMinutes ? Math.round((totalMinutes / weeklyGoalMinutes) * 100) : 0;
  const hours = totalMinutes / 60;
  document.getElementById("weeklyActual").textContent = `${hours.toFixed(1)}h`;
  document.getElementById("weeklyTarget").textContent = `${(weeklyGoalMinutes / 60).toFixed(0)}h`;
  document.getElementById("weekHours").textContent = hours.toFixed(1);
  document.getElementById("weekPercent").textContent = String(attainment);
  document.getElementById("goalTrack").setAttribute("aria-label", `目標達成率 ${attainment}%`);
  document.getElementById("goalBar").style.width = `${Math.min(attainment, 100)}%`;

  const weekStart = mondayOf(new Date());
  const minutesByDay = new Map();
  const minutesBySubject = new Map(subjects.map((subject) => [subject, 0]));
  for (const session of sessions) {
    const started = new Date(session.started_at);
    const dayKey = localDateKey(started);
    minutesByDay.set(dayKey, (minutesByDay.get(dayKey) || 0) + session.duration_minutes);
    if (session.subject && minutesBySubject.has(session.subject)) {
      minutesBySubject.set(session.subject, minutesBySubject.get(session.subject) + session.duration_minutes);
    }
  }

  const chart = document.getElementById("weekChart");
  chart.replaceChildren();
  const dailyGoal = weeklyGoalMinutes / 7;
  for (let offset = 0; offset < 7; offset += 1) {
    const day = new Date(weekStart);
    day.setDate(weekStart.getDate() + offset);
    const minutes = minutesByDay.get(localDateKey(day)) || 0;
    const column = document.createElement("div");
    column.className = `bar-column${localDateKey(day) === localDateKey(new Date()) ? " today" : ""}`;
    const bar = document.createElement("div");
    bar.className = "bar";
    const fill = document.createElement("span");
    fill.style.height = `${dailyGoal ? Math.min((minutes / dailyGoal) * 100, 100) : 0}%`;
    fill.title = `${(minutes / 60).toFixed(1)}時間`;
    bar.append(fill);
    const label = document.createElement("small");
    label.textContent = weekdays[day.getDay()];
    column.append(bar, label);
    chart.append(column);
  }

  const subjectProgress = document.getElementById("subjectProgress");
  subjectProgress.replaceChildren();
  for (const subject of subjects) {
    const subjectMinutes = minutesBySubject.get(subject) || 0;
    const percent = totalMinutes ? Math.round((subjectMinutes / totalMinutes) * 100) : 0;
    const row = document.createElement("div");
    row.className = "subject-row";
    const name = document.createElement("div");
    name.className = "subject-name";
    const dot = document.createElement("span");
    dot.className = `subject-dot ${subjectClasses[subject]}`;
    name.append(dot, document.createTextNode(subject));
    const track = document.createElement("div");
    track.className = "progress-track";
    const fill = document.createElement("span");
    fill.style.width = `${percent}%`;
    track.append(fill);
    const value = document.createElement("strong");
    value.textContent = `${percent}%`;
    row.append(name, track, value);
    subjectProgress.append(row);
  }
}

function setBillingMessage(message, isError = false) {
  const status = document.getElementById("billingMessage");
  status.textContent = message;
  status.classList.toggle("error", isError);
}

function renderLocalBillingPlan() {
  document.getElementById("billingCurrentPlan").textContent = localPlanLabels[localBillingPlan];
  document.getElementById("profilePlan").textContent = localPlanLabels[localBillingPlan];
  document.querySelectorAll("[data-demo-plan]").forEach((button) => {
    const selected = button.dataset.demoPlan === localBillingPlan;
    button.closest(".billing-offer").classList.toggle("selected", selected);
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  if (localBillingStorageError) {
    setBillingMessage(`このブラウザーではデモ状態を保存できません: ${localBillingStorageError}`, true);
  }
}

function selectLocalBillingPlan(planKey) {
  if (!Object.prototype.hasOwnProperty.call(localPlanLabels, planKey)) {
    setBillingMessage("選択したプランは利用できません。", true);
    return;
  }
  try {
    window.localStorage.setItem(localPlanStorageKey, planKey);
    localBillingStorageError = null;
  } catch (error) {
    localBillingStorageError = error.message;
    setBillingMessage(`プランを保存できませんでした: ${error.message}`, true);
    return;
  }
  localBillingPlan = planKey;
  renderLocalBillingPlan();
  setBillingMessage(`${localPlanLabels[planKey]}に切り替えました。デモのため決済・入金は発生していません。`);
}

async function loadUserData(user) {
  if (!authClient || !user) return;
  setSyncStatus("アカウントのデータを読み込んでいます…");
  const weekStart = mondayOf(new Date());
  const nextWeek = new Date(weekStart);
  nextWeek.setDate(nextWeek.getDate() + 7);
  const { error: profileError } = await authClient
    .from("study_profiles")
    .upsert({ user_id: user.id }, { onConflict: "user_id", ignoreDuplicates: true });
  if (profileError) throw profileError;

  const [profileResult, taskResult, examResult, sessionResult, bookResult, wbsResult] = await Promise.all([
    authClient.from("study_profiles").select("weekly_goal_minutes").eq("user_id", user.id).single(),
    authClient.from("study_tasks").select("id,title,subject,estimated_minutes,scheduled_for,is_completed,created_at").eq("user_id", user.id).order("scheduled_for").order("created_at"),
    authClient.from("study_exams").select("id,title,exam_date,duration_minutes,exam_type").eq("user_id", user.id).order("exam_date"),
    authClient.from("study_sessions").select("id,subject,duration_minutes,started_at").eq("user_id", user.id).gte("started_at", weekStart.toISOString()).lt("started_at", nextWeek.toISOString()).order("started_at"),
    authClient.from("study_books").select("id,title,author,isbn,subject,page_count,source,created_at").eq("user_id", user.id).order("created_at", { ascending: false }),
    authClient.from("study_wbs_items").select("id,parent_id,title,progress_percent,sort_order,created_at,updated_at").eq("user_id", user.id).order("sort_order").order("created_at"),
  ]);
  for (const result of [profileResult, taskResult, examResult, sessionResult, bookResult, wbsResult]) {
    if (result.error) throw result.error;
  }
  if (currentUser?.id !== user.id) return;
  weeklyGoalMinutes = profileResult.data.weekly_goal_minutes;
  tasks = taskResult.data;
  exams = examResult.data;
  sessions = sessionResult.data;
  books = bookResult.data;
  wbsItems = wbsResult.data;
  currentUser = user;
  loadedUserId = user.id;
  renderDate();
  renderExams();
  renderBooks();
  renderWbs();
  renderProgress();
  setSyncStatus("データを同期しました");
  await refreshHandwrittenNotes().catch((error) => {
    setHandwritingStatus(`ノートを読み込めませんでした。supabase-handwritten-notes.sqlを適用済みか確認してください: ${error.message}`, true);
  });
  subscribeToUserData(user.id);
}

function subscribeToUserData(userId) {
  if (realtimeChannel) authClient.removeChannel(realtimeChannel);
  let channel = authClient.channel(`study-data-${userId}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "study_profiles", filter: `user_id=eq.${userId}` }, () => {
      loadUserData(currentUser).catch((error) => setSyncStatus(`設定の同期に失敗しました: ${error.message}`, true));
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "study_tasks", filter: `user_id=eq.${userId}` }, () => {
      loadUserData(currentUser).catch((error) => setSyncStatus(`タスクの同期に失敗しました: ${error.message}`, true));
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "study_exams", filter: `user_id=eq.${userId}` }, () => {
      loadUserData(currentUser).catch((error) => setSyncStatus(`試験予定の同期に失敗しました: ${error.message}`, true));
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "study_sessions", filter: `user_id=eq.${userId}` }, () => {
      refreshSessions().catch((error) => setSyncStatus(`学習記録の同期に失敗しました: ${error.message}`, true));
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "study_books", filter: `user_id=eq.${userId}` }, () => {
      loadUserData(currentUser).catch((error) => setSyncStatus(`参考書の同期に失敗しました: ${error.message}`, true));
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "study_wbs_items", filter: `user_id=eq.${userId}` }, () => {
      loadUserData(currentUser).catch((error) => setSyncStatus(`WBSの同期に失敗しました: ${error.message}`, true));
    });
  if (handwritingTableAvailable) {
    channel = channel.on("postgres_changes", {
      event: "*",
      schema: "public",
      table: "study_handwritten_notes",
      filter: `user_id=eq.${userId}`,
    }, () => {
      refreshHandwrittenNotes().catch((error) => setHandwritingStatus(`ノート一覧を同期できませんでした: ${error.message}`, true));
    });
  }
  realtimeChannel = channel.subscribe((status) => {
    if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
      setSyncStatus("リアルタイム同期を開始できませんでした。再読み込みで最新データを取得できます。", true);
    }
  });
}

async function refreshSessions() {
  const weekStart = mondayOf(new Date());
  const nextWeek = new Date(weekStart);
  nextWeek.setDate(nextWeek.getDate() + 7);
  const { data, error } = await authClient
    .from("study_sessions")
    .select("id,subject,duration_minutes,started_at")
    .eq("user_id", currentUser.id)
    .gte("started_at", weekStart.toISOString())
    .lt("started_at", nextWeek.toISOString())
    .order("started_at");
  if (error) throw error;
  sessions = data;
  renderProgress();
}

async function addTask(event) {
  event.preventDefault();
  const title = document.getElementById("taskName").value.trim();
  const subject = document.getElementById("taskSubject").value;
  const minutes = Number(document.getElementById("taskMinutes").value);
  const scheduledFor = document.getElementById("taskDate").value;
  if (!title || !scheduledFor || !Number.isInteger(minutes) || minutes < 1) return;
  const { data, error } = await authClient
    .from("study_tasks")
    .insert({
      user_id: currentUser.id,
      title,
      subject,
      estimated_minutes: minutes,
      scheduled_for: scheduledFor,
    })
    .select("id,title,subject,estimated_minutes,scheduled_for,is_completed,created_at")
    .single();
  if (error) {
    setSyncStatus(`タスクを保存できませんでした: ${error.message}`, true);
    return;
  }
  tasks.push(data);
  renderTasks();
  modal.close();
  event.currentTarget.reset();
  document.getElementById("taskDate").value = localDateKey(currentDate);
  setSyncStatus("タスクを保存しました");
}

async function toggleTask(taskId) {
  const task = tasks.find((item) => item.id === taskId);
  if (!task) return;
  const nextCompleted = !task.is_completed;
  const { data, error } = await authClient
    .from("study_tasks")
    .update({
      is_completed: nextCompleted,
      completed_at: nextCompleted ? new Date().toISOString() : null,
    })
    .eq("id", taskId)
    .eq("user_id", currentUser.id)
    .select("id")
    .single();
  if (error || !data) {
    setSyncStatus(`タスクの更新に失敗しました: ${error?.message || "対象のタスクが見つかりません。"}`, true);
    return;
  }
  task.is_completed = nextCompleted;
  renderTasks();
  setSyncStatus("タスクを同期しました");
}

async function addExam(event) {
  event.preventDefault();
  const title = document.getElementById("examName").value.trim();
  const examDate = document.getElementById("examDate").value;
  const minutes = Number(document.getElementById("examMinutes").value);
  const type = document.getElementById("examType").value;
  if (!title || !examDate || !Number.isInteger(minutes) || minutes < 1) return;
  const { data, error } = await authClient
    .from("study_exams")
    .insert({
      user_id: currentUser.id,
      title,
      exam_date: examDate,
      duration_minutes: minutes,
      exam_type: type,
    })
    .select("id,title,exam_date,duration_minutes,exam_type")
    .single();
  if (error) {
    setSyncStatus(`試験予定を保存できませんでした: ${error.message}`, true);
    return;
  }
  exams.push(data);
  renderExams();
  examModal.close();
  event.currentTarget.reset();
  setSyncStatus("試験予定を保存しました");
}

function normalizeIsbn(value) {
  const isbn = value.toUpperCase().replace(/[\s-]/g, "");
  const valid10 = /^[0-9]{9}[0-9X]$/.test(isbn)
    && [...isbn].reduce((sum, digit, index) => sum + (digit === "X" ? 10 : Number(digit)) * (10 - index), 0) % 11 === 0;
  const valid13 = /^[0-9]{13}$/.test(isbn)
    && [...isbn].reduce((sum, digit, index) => sum + Number(digit) * (index % 2 === 0 ? 1 : 3), 0) % 10 === 0;
  if (!valid10 && !valid13) throw new Error("ISBN-10またはISBN-13を確認してください。");
  return isbn;
}

function setBookImportStatus(message, isError = false) {
  const status = document.getElementById("bookImportStatus");
  status.textContent = message;
  status.classList.toggle("error", isError);
}

function setBookMetadata({ title, author, isbn, pageCount, source }) {
  if (title) document.getElementById("bookTitle").value = title.trim().slice(0, 200);
  if (author) document.getElementById("bookAuthor").value = author.trim().slice(0, 160);
  if (isbn) document.getElementById("bookIsbn").value = isbn;
  if (pageCount) document.getElementById("bookPageCount").value = String(pageCount);
  if (source) document.getElementById("bookForm").dataset.source = source;
}

async function lookupBookByIsbn() {
  const isbn = normalizeIsbn(document.getElementById("bookIsbn").value);
  setBookImportStatus("書誌情報を検索しています…");
  const response = await fetch(`https://openlibrary.org/api/books?bibkeys=ISBN:${encodeURIComponent(isbn)}&format=json&jscmd=data`);
  if (!response.ok) throw new Error(`書誌情報の検索に失敗しました（HTTP ${response.status}）。`);
  const records = await response.json();
  const record = records[`ISBN:${isbn}`];
  if (!record) throw new Error("書誌情報が見つかりませんでした。書名などを手入力してください。");
  setBookMetadata({
    title: record.title,
    author: record.authors?.map((author) => author.name).join(", "),
    isbn,
    pageCount: record.number_of_pages,
    source: "isbn",
  });
  setBookImportStatus("書誌情報を入力しました。内容を確認して保存してください。");
}

async function readPdfMetadata(file) {
  const pdfjs = await import("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.worker.min.mjs";
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  try {
    const { info } = await pdf.getMetadata();
    return { title: info.Title, author: info.Author, pageCount: pdf.numPages };
  } finally {
    await pdf.destroy();
  }
}

async function readEpubMetadata(file) {
  if (typeof window.ePub !== "function") throw new Error("EPUB読み込みライブラリを読み込めませんでした。");
  const epub = window.ePub(await file.arrayBuffer());
  try {
    const book = await epub.ready;
    return { title: book.package.metadata.title, author: book.package.metadata.creator };
  } finally {
    epub.destroy();
  }
}

async function readCoverText(file) {
  if (!window.Tesseract) {
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
      script.onload = resolve;
      script.onerror = () => reject(new Error("表紙OCRライブラリを読み込めませんでした。"));
      document.head.append(script);
    });
  }
  const worker = await window.Tesseract.createWorker("jpn+eng");
  try {
    const result = await worker.recognize(file);
    return result.data.text;
  } finally {
    await worker.terminate();
  }
}

function stopIsbnCamera() {
  const video = document.getElementById("isbnVideo");
  if (video.srcObject) {
    for (const track of video.srcObject.getTracks()) track.stop();
    video.srcObject = null;
  }
  video.hidden = true;
  isbnScanActive = false;
}

let isbnScanActive = false;

async function startIsbnCamera() {
  if (!("BarcodeDetector" in window) || !navigator.mediaDevices?.getUserMedia) {
    throw new Error("このブラウザーではバーコード読み取りに対応していません。ISBNを手入力してください。");
  }
  stopIsbnCamera();
  const detector = new BarcodeDetector({ formats: ["ean_13"] });
  const video = document.getElementById("isbnVideo");
  video.srcObject = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
  video.hidden = false;
  await video.play();
  isbnScanActive = true;
  setBookImportStatus("ISBNバーコードをカメラに映してください。");
  const scanFrame = async () => {
    if (!isbnScanActive) return;
    try {
      const codes = await detector.detect(video);
      const isbn = codes.map((code) => code.rawValue).find((value) => {
        try {
          normalizeIsbn(value);
          return true;
        } catch {
          return false;
        }
      });
      if (isbn) {
        document.getElementById("bookIsbn").value = normalizeIsbn(isbn);
        stopIsbnCamera();
        await lookupBookByIsbn();
        return;
      }
    } catch (error) {
      stopIsbnCamera();
      setBookImportStatus(error.message || "バーコードを読み取れませんでした。", true);
      return;
    }
    requestAnimationFrame(scanFrame);
  };
  requestAnimationFrame(scanFrame);
}

async function addBook(event) {
  event.preventDefault();
  const title = document.getElementById("bookTitle").value.trim();
  const author = document.getElementById("bookAuthor").value.trim();
  const isbnValue = document.getElementById("bookIsbn").value.trim();
  const pageCountValue = document.getElementById("bookPageCount").value;
  const source = document.getElementById("bookForm").dataset.source || (isbnValue ? "isbn" : "manual");
  let isbn = null;
  if (isbnValue) isbn = normalizeIsbn(isbnValue);
  const pageCount = pageCountValue ? Number(pageCountValue) : null;
  if (!title || (pageCount !== null && (!Number.isInteger(pageCount) || pageCount < 1 || pageCount > 100000))) {
    setBookImportStatus("書名とページ数を確認してください。", true);
    return;
  }
  const saveButton = document.getElementById("saveBook");
  saveButton.disabled = true;
  try {
    const { data, error } = await authClient.from("study_books").insert({
      user_id: currentUser.id,
      title,
      author,
      isbn,
      subject: document.getElementById("bookSubject").value,
      page_count: pageCount,
      source,
    }).select("id,title,author,isbn,subject,page_count,source,created_at").single();
    if (error) throw error;
    books.unshift(data);
    renderBooks();
    stopIsbnCamera();
    bookModal.close();
    document.getElementById("bookForm").reset();
    delete document.getElementById("bookForm").dataset.source;
    setSyncStatus("参考書を保存しました");
  } catch (error) {
    setBookImportStatus(`参考書を保存できませんでした: ${error.message}`, true);
  } finally {
    saveButton.disabled = false;
  }
}

function getWbsLevel(itemId) {
  let level = 1;
  let current = wbsItems.find((item) => item.id === itemId);
  const visited = new Set([itemId]);
  while (current?.parent_id) {
    if (visited.has(current.parent_id)) return 5;
    visited.add(current.parent_id);
    current = wbsItems.find((item) => item.id === current.parent_id);
    level += 1;
  }
  return level;
}

function openWbsRegistration(parentId = "") {
  document.getElementById("wbsForm").reset();
  document.getElementById("wbsFormMessage").textContent = "";
  document.getElementById("wbsFormMessage").classList.remove("error");
  populateWbsParents(parentId);
  wbsModal.showModal();
}

async function addWbsItem(event) {
  event.preventDefault();
  const title = document.getElementById("wbsTitle").value.trim();
  const parentValue = document.getElementById("wbsParent").value;
  const parentId = parentValue || null;
  const progress = Number(document.getElementById("wbsProgress").value);
  const message = document.getElementById("wbsFormMessage");
  if (!title || title.length > 200 || !Number.isInteger(progress) || progress < 0 || progress > 100) {
    message.textContent = "項目名と進捗率（0〜100%）を確認してください。";
    message.classList.add("error");
    return;
  }
  if (parentId && (!wbsItems.some((item) => item.id === parentId) || getWbsLevel(parentId) >= 5)) {
    message.textContent = "親項目を確認してください。階層は5段までです。";
    message.classList.add("error");
    return;
  }
  const siblings = wbsItems.filter((item) => item.parent_id === parentId);
  const { data, error } = await authClient.from("study_wbs_items").insert({
    user_id: currentUser.id,
    parent_id: parentId,
    title,
    progress_percent: progress,
    sort_order: siblings.length,
  }).select("id,parent_id,title,progress_percent,sort_order,created_at,updated_at").single();
  if (error) {
    message.textContent = `項目を保存できませんでした: ${error.message}`;
    message.classList.add("error");
    return;
  }
  wbsItems.push(data);
  renderWbs();
  wbsModal.close();
  setSyncStatus("WBS項目を保存しました");
}

async function updateWbsProgress(itemId) {
  const input = wbsList.querySelector(`[data-wbs-progress="${itemId}"]`);
  const progress = Number(input?.value);
  if (!Number.isInteger(progress) || progress < 0 || progress > 100) {
    setSyncStatus("進捗率は0〜100の整数で入力してください。", true);
    return;
  }
  const { data, error } = await authClient.from("study_wbs_items")
    .update({ progress_percent: progress, updated_at: new Date().toISOString() })
    .eq("id", itemId)
    .eq("user_id", currentUser.id)
    .select("id,progress_percent,updated_at")
    .single();
  if (error) {
    setSyncStatus(`WBS進捗を保存できませんでした: ${error.message}`, true);
    return;
  }
  const item = wbsItems.find((entry) => entry.id === data.id);
  if (item) {
    item.progress_percent = data.progress_percent;
    item.updated_at = data.updated_at;
  }
  renderWbs();
  setSyncStatus("WBS進捗を保存しました");
}

async function deleteWbsItem(itemId) {
  const hasChildren = wbsItems.some((item) => item.parent_id === itemId);
  if (hasChildren && !window.confirm("この項目と配下の子項目をすべて削除します。続けますか？")) return;
  const { error } = await authClient.from("study_wbs_items").delete()
    .eq("id", itemId)
    .eq("user_id", currentUser.id);
  if (error) {
    setSyncStatus(`WBS項目を削除できませんでした: ${error.message}`, true);
    return;
  }
  const deletedIds = new Set([itemId]);
  let addedDescendant = true;
  while (addedDescendant) {
    addedDescendant = false;
    for (const item of wbsItems) {
      if (item.parent_id && deletedIds.has(item.parent_id) && !deletedIds.has(item.id)) {
        deletedIds.add(item.id);
        addedDescendant = true;
      }
    }
  }
  wbsItems = wbsItems.filter((item) => !deletedIds.has(item.id));
  renderWbs();
  setSyncStatus("WBS項目を削除しました");
}

function renderTimer() {
  const minutes = Math.floor(timerRemainingMs / 60000);
  const seconds = Math.floor((timerRemainingMs % 60000) / 1000);
  timerDisplay.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

async function saveFocusSegment(startedAt, durationMs, subject) {
  const durationMinutes = Math.floor(durationMs / 60000);
  if (durationMinutes < 1 || !currentUser || !authClient) return;
  const userId = currentUser.id;
  const { error } = await authClient.from("study_sessions").insert({
    user_id: userId,
    subject,
    duration_minutes: durationMinutes,
    started_at: new Date(startedAt).toISOString(),
  });
  if (error) {
    setSyncStatus(`学習記録を保存できませんでした: ${error.message}`, true);
    return;
  }
  if (currentUser?.id === userId) await refreshSessions();
  setSyncStatus(`${durationMinutes}分の学習記録を同期しました`);
}

function startTimer(subject = focusSubject) {
  if (timerId) return;
  focusSubject = subject;
  focusStartedAt = Date.now();
  timerEndsAt = focusStartedAt + timerRemainingMs;
  timerButtonIcon.textContent = "Ⅱ";
  timerButtonText.textContent = "集中を停止";
  timerId = setInterval(() => {
    timerRemainingMs = Math.max(0, timerEndsAt - Date.now());
    renderTimer();
    if (timerRemainingMs === 0) {
      clearInterval(timerId);
      timerId = null;
      const sessionStartedAt = focusStartedAt;
      const sessionDuration = Date.now() - focusStartedAt;
      const sessionSubject = focusSubject;
      timerRemainingMs = 25 * 60 * 1000;
      focusSubject = null;
      timerButtonIcon.textContent = "▶";
      timerButtonText.textContent = "集中を開始";
      renderTimer();
      saveFocusSegment(sessionStartedAt, sessionDuration, sessionSubject)
        .catch((error) => setSyncStatus(`学習記録を更新できませんでした: ${error.message}`, true));
    }
  }, 250);
}

function pauseTimer() {
  if (!timerId) return;
  clearInterval(timerId);
  timerId = null;
  timerRemainingMs = Math.max(0, timerEndsAt - Date.now());
  const sessionStartedAt = focusStartedAt;
  const sessionDuration = Date.now() - focusStartedAt;
  const sessionSubject = focusSubject;
  timerButtonIcon.textContent = "▶";
  timerButtonText.textContent = "集中を再開";
  renderTimer();
  saveFocusSegment(sessionStartedAt, sessionDuration, sessionSubject)
    .catch((error) => setSyncStatus(`学習記録を更新できませんでした: ${error.message}`, true));
}

prevDate.addEventListener("click", () => {
  currentDate.setDate(currentDate.getDate() - 1);
  renderDate();
});
nextDate.addEventListener("click", () => {
  currentDate.setDate(currentDate.getDate() + 1);
  renderDate();
});
document.getElementById("openModal").addEventListener("click", () => {
  document.getElementById("taskDate").value = localDateKey(currentDate);
  modal.showModal();
});
document.getElementById("closeModal").addEventListener("click", () => modal.close());
document.getElementById("taskForm").addEventListener("submit", (event) => {
  addTask(event).catch((error) => setSyncStatus(`タスクを保存できませんでした: ${error.message}`, true));
});
taskList.addEventListener("click", (event) => {
  const card = event.target.closest(".task-card");
  if (!card) return;
  if (event.target.closest(".check")) {
    toggleTask(card.dataset.id).catch((error) => setSyncStatus(`タスクを更新できませんでした: ${error.message}`, true));
  } else if (event.target.closest(".play")) {
    if (timerId) pauseTimer();
    startTimer(card.dataset.subject);
  }
});
document.querySelectorAll(".nav-item[data-view]").forEach((item) => {
  item.addEventListener("click", () => {
    const nextView = item.dataset.view;
    const notesActive = !document.getElementById("handwritingView").hidden;
    if (notesActive && nextView !== "notes") {
      if (!confirmDiscardHandwritingChanges()) return;
      if (handwritingDirty) resetHandwritingEditor();
    }
    document.querySelectorAll(".nav-item[data-view]").forEach((nav) => nav.classList.remove("active"));
    item.classList.add("active");
    const showNotes = nextView === "notes";
    const showBilling = nextView === "billing";
    document.getElementById("main").classList.toggle("notes-active", showNotes);
    document.getElementById("main").classList.toggle("billing-active", showBilling);
    document.getElementById("dashboard").hidden = showNotes || showBilling;
    document.getElementById("handwritingView").hidden = !showNotes;
    document.getElementById("billingView").hidden = !showBilling;
    document.getElementById("dateHeading").hidden = showNotes;
    document.getElementById("notesHeading").hidden = !showNotes;
    document.getElementById("billingHeading").hidden = !showBilling;
    if (showNotes) requestAnimationFrame(resizeHandwritingCanvas);
    if (showBilling) renderLocalBillingPlan();
  });
});
document.querySelectorAll("[data-demo-plan]").forEach((button) => {
  button.addEventListener("click", () => selectLocalBillingPlan(button.dataset.demoPlan));
});
window.addEventListener("storage", (event) => {
  if (event.key !== localPlanStorageKey) return;
  if (!event.newValue) {
    localBillingPlan = "free";
  } else if (Object.prototype.hasOwnProperty.call(localPlanLabels, event.newValue)) {
    localBillingPlan = event.newValue;
  } else {
    localBillingStorageError = "別のタブに認識できないデモプラン設定があります。Freeプランを選び直してください。";
    renderLocalBillingPlan();
    return;
  }
  renderLocalBillingPlan();
  setBillingMessage("別のタブでプラン表示が更新されました。決済・入金は発生していません。");
});
renderLocalBillingPlan();
document.getElementById("newHandwritingNote").addEventListener("click", () => {
  if (!confirmDiscardHandwritingChanges()) return;
  resetHandwritingEditor();
  requestAnimationFrame(resizeHandwritingCanvas);
  setHandwritingStatus("新しいノートです。書いた後に保存してください。");
  handwritingTitleInput.focus();
});
handwritingTitleInput.addEventListener("input", markHandwritingChanged);
document.querySelectorAll("[data-drawing-tool]").forEach((button) => {
  button.addEventListener("click", () => {
    handwritingTool = button.dataset.drawingTool;
    document.querySelectorAll("[data-drawing-tool]").forEach((toolButton) => {
      const selected = toolButton === button;
      toolButton.classList.toggle("active", selected);
      toolButton.setAttribute("aria-pressed", String(selected));
    });
  });
});
document.getElementById("handwritingColor").addEventListener("input", (event) => {
  handwritingColor = event.currentTarget.value;
});
handwritingThicknessInput.addEventListener("input", (event) => {
  handwritingThickness = Number(event.currentTarget.value);
  handwritingThicknessValue.value = `${handwritingThickness}px`;
});
document.getElementById("undoHandwriting").addEventListener("click", () => {
  if (!handwritingStrokes.length) return;
  const removed = handwritingStrokes.pop();
  handwritingPointCount -= removed.points.length;
  renderHandwritingCanvas();
  markHandwritingChanged();
});
document.getElementById("clearHandwriting").addEventListener("click", () => {
  if (!handwritingStrokes.length || !window.confirm("このノートの描画をすべて消去しますか？")) return;
  handwritingStrokes = [];
  activeHandwritingStroke = null;
  handwritingPointCount = 0;
  renderHandwritingCanvas();
  markHandwritingChanged();
});
document.getElementById("saveHandwriting").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    await saveHandwrittenNote();
  } catch (error) {
    setHandwritingStatus(`ノートを保存できませんでした: ${error.message}`, true);
  } finally {
    button.disabled = false;
  }
});
handwritingCanvas.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
  if (handwritingPointCount >= 20000) {
    setHandwritingStatus("描画量が上限に達しました。保存するか、元に戻してから続けてください。", true);
    return;
  }
  event.preventDefault();
  handwritingCanvas.setPointerCapture(event.pointerId);
  const point = getHandwritingPoint(event);
  activeHandwritingStroke = {
    tool: handwritingTool,
    color: handwritingColor,
    thickness: handwritingThickness,
    points: [point],
  };
  handwritingStrokes.push(activeHandwritingStroke);
  handwritingPointCount += 1;
  drawHandwritingSegment(activeHandwritingStroke, point);
  markHandwritingChanged();
});
handwritingCanvas.addEventListener("pointermove", (event) => {
  if (!activeHandwritingStroke) return;
  event.preventDefault();
  if (handwritingPointCount >= 20000) {
    setHandwritingStatus("描画量が上限に達しました。保存するか、元に戻してから続けてください。", true);
    return;
  }
  const point = getHandwritingPoint(event);
  const previous = activeHandwritingStroke.points[activeHandwritingStroke.points.length - 1];
  activeHandwritingStroke.points.push(point);
  handwritingPointCount += 1;
  drawHandwritingSegment(activeHandwritingStroke, previous, point);
});
function finishHandwritingStroke(event) {
  if (activeHandwritingStroke && handwritingCanvas.hasPointerCapture(event.pointerId)) {
    handwritingCanvas.releasePointerCapture(event.pointerId);
  }
  activeHandwritingStroke = null;
}
handwritingCanvas.addEventListener("pointerup", finishHandwritingStroke);
handwritingCanvas.addEventListener("pointercancel", finishHandwritingStroke);
handwritingCanvas.addEventListener("lostpointercapture", () => {
  activeHandwritingStroke = null;
});
handwritingNoteList.addEventListener("click", async (event) => {
  const remove = event.target.closest("button[data-handwriting-delete]");
  if (remove) {
    if (!confirmDiscardHandwritingChanges()) return;
    if (handwritingDirty) resetHandwritingEditor();
    if (!window.confirm("このノートを削除しますか？")) return;
    remove.disabled = true;
    try {
      const noteId = remove.dataset.handwritingDelete;
      const { error } = await authClient.from("study_handwritten_notes").delete()
        .eq("id", noteId).eq("user_id", currentUser.id);
      if (error) throw error;
      handwrittenNotes = handwrittenNotes.filter((note) => note.id !== noteId);
      if (activeHandwrittenNoteId === noteId) resetHandwritingEditor();
      else renderHandwrittenNotes();
      setHandwritingStatus("ノートを削除しました。");
    } catch (error) {
      remove.disabled = false;
      setHandwritingStatus(`ノートを削除できませんでした: ${error.message}`, true);
    }
    return;
  }
  const select = event.target.closest("button[data-handwriting-select]");
  if (!select) return;
  try {
    await openHandwrittenNote(select.dataset.handwritingSelect);
  } catch (error) {
    setHandwritingStatus(`ノートを開けませんでした: ${error.message}`, true);
  }
});
window.addEventListener("resize", resizeHandwritingCanvas);
document.getElementById("timerButton").addEventListener("click", () => {
  if (timerId) pauseTimer();
  else startTimer();
});
document.getElementById("openExamModal").addEventListener("click", () => {
  const defaultExamDate = new Date(currentDate);
  defaultExamDate.setDate(defaultExamDate.getDate() + 7);
  document.getElementById("examDate").value = localDateKey(defaultExamDate);
  examModal.showModal();
});
document.getElementById("closeExamModal").addEventListener("click", () => examModal.close());
document.getElementById("examForm").addEventListener("submit", (event) => {
  addExam(event).catch((error) => setSyncStatus(`試験予定を保存できませんでした: ${error.message}`, true));
});
function openBookRegistration() {
  document.getElementById("bookForm").reset();
  delete document.getElementById("bookForm").dataset.source;
  document.getElementById("bookImportStatus").textContent = "";
  bookModal.showModal();
}
document.getElementById("openBookModal").addEventListener("click", openBookRegistration);
document.getElementById("openBookModalPanel").addEventListener("click", openBookRegistration);
document.getElementById("closeBookModal").addEventListener("click", () => {
  stopIsbnCamera();
  bookModal.close();
});
bookModal.addEventListener("close", stopIsbnCamera);
document.getElementById("bookForm").addEventListener("submit", (event) => {
  addBook(event).catch((error) => setBookImportStatus(error.message || "参考書を保存できませんでした。", true));
});
document.getElementById("lookupIsbn").addEventListener("click", () => {
  lookupBookByIsbn().catch((error) => setBookImportStatus(error.message || "書誌情報を取得できませんでした。", true));
});
document.getElementById("scanIsbn").addEventListener("click", () => {
  startIsbnCamera().catch((error) => {
    stopIsbnCamera();
    setBookImportStatus(error.message || "カメラを起動できませんでした。", true);
  });
});
document.getElementById("bookDocument").addEventListener("change", async (event) => {
  const file = event.currentTarget.files[0];
  if (!file) return;
  if (file.size > 40 * 1024 * 1024) {
    setBookImportStatus("ファイルは40MB以下にしてください。", true);
    return;
  }
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  const isEpub = file.type === "application/epub+zip" || /\.epub$/i.test(file.name);
  if (!isPdf && !isEpub) {
    setBookImportStatus("PDFまたはEPUBファイルを選択してください。", true);
    return;
  }
  document.getElementById("bookForm").dataset.source = isPdf ? "pdf" : "epub";
  setBookImportStatus(`${isPdf ? "PDF" : "EPUB"}のメタデータを読み込んでいます…`);
  try {
    const metadata = isPdf ? await readPdfMetadata(file) : await readEpubMetadata(file);
    setBookMetadata({
      title: metadata.title || file.name.replace(/\.(pdf|epub)$/i, ""),
      author: metadata.author,
      pageCount: metadata.pageCount,
      source: isPdf ? "pdf" : "epub",
    });
    setBookImportStatus("ファイルから情報を読み込みました。内容を確認して保存してください。ファイル本体は送信されません。");
  } catch (error) {
    setBookImportStatus(`ファイルを解析できませんでした: ${error.message}`, true);
  }
});
document.getElementById("bookCover").addEventListener("change", async (event) => {
  const file = event.currentTarget.files[0];
  if (!file) return;
  if (file.size > 20 * 1024 * 1024) {
    setBookImportStatus("表紙画像は20MB以下にしてください。", true);
    return;
  }
  document.getElementById("bookForm").dataset.source = "cover";
  setBookImportStatus("表紙をブラウザー内でOCR解析しています…");
  try {
    const text = await readCoverText(file);
    const lines = text.split(/\r?\n/).map((line) => line.trim()).filter((line) => line.length > 1);
    const isbnCandidate = text.match(/97[89](?:[\s-]*\d){10}/)?.[0];
    let isbn = null;
    if (isbnCandidate) {
      try {
        isbn = normalizeIsbn(isbnCandidate);
      } catch {
        isbn = null;
      }
    }
    setBookMetadata({
      title: lines[0],
      author: lines[1],
      isbn,
      source: "cover",
    });
    if (isbn) {
      try {
        await lookupBookByIsbn();
        document.getElementById("bookForm").dataset.source = "cover";
      } catch (error) {
        setBookImportStatus(`OCRは完了しましたが、ISBN検索に失敗しました: ${error.message}`, true);
      }
    } else {
      setBookImportStatus("OCR結果を入力しました。書名・著者を確認して保存してください。");
    }
  } catch (error) {
    setBookImportStatus(`表紙を読み取れませんでした: ${error.message}`, true);
  }
});
bookList.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-book-id]");
  if (!button) return;
  button.disabled = true;
  try {
    const { error } = await authClient.from("study_books").delete()
      .eq("id", button.dataset.bookId)
      .eq("user_id", currentUser.id);
    if (error) throw error;
    books = books.filter((book) => book.id !== button.dataset.bookId);
    renderBooks();
    setSyncStatus("参考書を削除しました");
  } catch (error) {
    button.disabled = false;
    setSyncStatus(`参考書を削除できませんでした: ${error.message}`, true);
  }
});
document.getElementById("openWbsModal").addEventListener("click", () => openWbsRegistration());
document.getElementById("closeWbsModal").addEventListener("click", () => wbsModal.close());
document.getElementById("wbsForm").addEventListener("submit", (event) => {
  addWbsItem(event).catch((error) => {
    const message = document.getElementById("wbsFormMessage");
    message.textContent = `項目を保存できませんでした: ${error.message}`;
    message.classList.add("error");
  });
});
wbsList.addEventListener("click", async (event) => {
  const addChild = event.target.closest("button[data-wbs-child]");
  if (addChild) {
    openWbsRegistration(addChild.dataset.wbsChild);
    return;
  }
  const saveButton = event.target.closest("button[data-wbs-save]");
  if (saveButton) {
    saveButton.disabled = true;
    try {
      await updateWbsProgress(saveButton.dataset.wbsSave);
    } catch (error) {
      setSyncStatus(`WBS進捗を保存できませんでした: ${error.message}`, true);
    } finally {
      saveButton.disabled = false;
    }
    return;
  }
  const deleteButton = event.target.closest("button[data-wbs-delete]");
  if (deleteButton) {
    deleteButton.disabled = true;
    try {
      await deleteWbsItem(deleteButton.dataset.wbsDelete);
    } catch (error) {
      setSyncStatus(`WBS項目を削除できませんでした: ${error.message}`, true);
      deleteButton.disabled = false;
    }
  }
});
document.querySelectorAll(".insight-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".insight-tab").forEach((item) => {
      item.classList.toggle("active", item === tab);
      item.setAttribute("aria-selected", item === tab ? "true" : "false");
    });
    const activePanelId = { progress: "progressPanel", exams: "examPanel", books: "booksPanel", wbs: "wbsPanel" }[tab.dataset.tab];
    document.querySelectorAll(".insight-panel").forEach((panel) => panel.classList.toggle("active", panel.id === activePanelId));
  });
});

const authMessage = document.getElementById("authMessage");
const authSetup = document.getElementById("authSetup");
const authForm = document.getElementById("authForm");
const authSubmit = document.getElementById("authSubmit");
const authPassword = document.getElementById("authPassword");
const forgotPassword = document.getElementById("forgotPassword");
const loginTab = document.getElementById("loginTab");
const signupTab = document.getElementById("signupTab");
const authPanel = document.getElementById("authPanel");
const mfaPanel = document.getElementById("mfaPanel");
const mfaForm = document.getElementById("mfaForm");
const mfaMessage = document.getElementById("mfaMessage");
const mfaSubmit = document.getElementById("mfaSubmit");
let authMode = "login";
let authClient = null;
let mfaFlowMode = "";
let mfaFactorId = "";
let mfaChallengeId = "";
let mfaVerifiedUserId = null;
let mfaProcessingUserId = null;

function setAuthMode(mode) {
  authMode = mode;
  const isSignup = mode === "signup";
  loginTab.classList.toggle("active", !isSignup);
  signupTab.classList.toggle("active", isSignup);
  loginTab.setAttribute("aria-selected", String(!isSignup));
  signupTab.setAttribute("aria-selected", String(isSignup));
  document.getElementById("authTitle").textContent = isSignup ? "アカウントを作成" : "おかえりなさい";
  document.querySelector(".auth-intro").textContent = isSignup
    ? "メールアドレスとパスワード、またはGoogle/Apple/Microsoftで登録できます。アカウント発行後、登録者と管理者へメールでお知らせします。"
    : "メールアドレス、Google、Apple、Microsoftでログインできます。";
  authSubmit.textContent = isSignup ? "新規登録" : "ログイン";
  authPassword.autocomplete = isSignup ? "new-password" : "current-password";
  forgotPassword.hidden = isSignup;
  showAuthMessage("");
}

loginTab.addEventListener("click", () => setAuthMode("login"));
signupTab.addEventListener("click", () => setAuthMode("signup"));

function showMfaStep(mode, message = "") {
  authPanel.hidden = true;
  mfaPanel.hidden = false;
  mfaFlowMode = mode;
  mfaMessage.textContent = message;
  mfaMessage.classList.remove("error");
  document.getElementById("mfaQrArea").hidden = mode !== "setup";
  if (mode === "setup") {
    document.getElementById("mfaTitle").textContent = "認証アプリを設定";
    document.getElementById("mfaInstructions").textContent = "二段階認証が必須です。QRコードを認証アプリで読み取り、表示された6桁コードを入力してください。";
    mfaSubmit.textContent = "登録して続行";
    mfaSubmit.hidden = false;
  } else if (mode === "challenge") {
    document.getElementById("mfaTitle").textContent = "本人確認";
    document.getElementById("mfaInstructions").textContent = "認証アプリに表示された最新の6桁コードを入力してください。";
    mfaSubmit.textContent = "確認して続行";
    mfaSubmit.hidden = false;
  } else if (mode === "checking") {
    document.getElementById("mfaTitle").textContent = "認証を確認しています";
    document.getElementById("mfaInstructions").textContent = "アカウントのセキュリティ状態を確認しています…";
    mfaSubmit.hidden = true;
  } else {
    document.getElementById("mfaTitle").textContent = "認証を完了できません";
    document.getElementById("mfaInstructions").textContent = "認証設定を確認できませんでした。ログアウトして再試行してください。";
    mfaSubmit.hidden = true;
  }
}

async function challengeMfaFactor(factorId) {
  const { data, error } = await authClient.auth.mfa.challenge({ factorId });
  if (error) throw error;
  mfaFactorId = factorId;
  mfaChallengeId = data.id;
  showMfaStep("challenge");
}

async function activateMfaUser(user) {
  mfaVerifiedUserId = user.id;
  mfaPanel.hidden = true;
  authPanel.hidden = true;
  document.body.classList.add("authenticated");
  document.getElementById("profileEmail").textContent = user.email || "学習アカウント";
  const changedUser = currentUser?.id !== user.id;
  currentUser = user;
  if (changedUser || loadedUserId !== user.id) {
    try {
      await loadUserData(user);
    } catch (error) {
      setSyncStatus(`データ同期に失敗しました: ${error.message}`, true);
      console.error("Study data sync failed:", error);
    }
  }
}

async function continueAfterAuthentication(session) {
  const user = session?.user;
  if (!user || mfaVerifiedUserId === user.id || mfaProcessingUserId === user.id) return;
  mfaProcessingUserId = user.id;
  document.body.classList.remove("authenticated");
  showMfaStep("checking");
  try {
    const { data: assurance, error: assuranceError } = await authClient.auth.mfa.getAuthenticatorAssuranceLevel();
    if (assuranceError) throw assuranceError;
    if (assurance.currentLevel === "aal2") {
      await activateMfaUser(user);
      return;
    }

    const { data: factorData, error: factorsError } = await authClient.auth.mfa.listFactors();
    if (factorsError) throw factorsError;
    const factors = factorData.totp || [];
    const verifiedFactor = factors.find((factor) => factor.status === "verified");
    if (verifiedFactor) {
      await challengeMfaFactor(verifiedFactor.id);
      return;
    }

    for (const factor of factors.filter((item) => item.status === "unverified")) {
      const { error } = await authClient.auth.mfa.unenroll({ factorId: factor.id });
      if (error) throw error;
    }
    const { data: enrollment, error: enrollmentError } = await authClient.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: `Study Planner (${user.email || "account"})`,
    });
    if (enrollmentError) throw enrollmentError;
    if (!enrollment.totp?.qr_code || !enrollment.totp?.secret) {
      throw new Error("認証アプリの設定情報を取得できませんでした。");
    }
    mfaFactorId = enrollment.id;
    document.getElementById("mfaQrCode").src = enrollment.totp.qr_code;
    document.getElementById("mfaSecret").textContent = enrollment.totp.secret;
    showMfaStep("setup");
  } catch (error) {
    showMfaStep("error", error.message || "認証アプリの認証に失敗しました。");
    mfaMessage.classList.add("error");
  } finally {
    mfaProcessingUserId = null;
  }
}

const authConfig = window.SUPABASE_CONFIG;
if (authConfig?.url && authConfig?.anonKey && window.supabase?.createClient) {
  try {
    authClient = window.supabase.createClient(authConfig.url, authConfig.anonKey);
    authClient.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session?.user) {
        if (currentUser && timerId) pauseTimer();
        document.body.classList.remove("authenticated");
        currentUser = null;
        mfaVerifiedUserId = null;
        mfaProcessingUserId = null;
        mfaFactorId = "";
        mfaChallengeId = "";
        authPanel.hidden = false;
        mfaPanel.hidden = true;
        focusSubject = null;
        timerRemainingMs = 25 * 60 * 1000;
        renderTimer();
        if (realtimeChannel) {
          authClient.removeChannel(realtimeChannel);
          realtimeChannel = null;
        }
        loadedUserId = null;
        tasks = [];
        exams = [];
        sessions = [];
        books = [];
        wbsItems = [];
        handwrittenNotes = [];
        resetHandwritingEditor();
        renderBooks();
        renderWbs();
        return;
      }
      if (["INITIAL_SESSION", "SIGNED_IN", "TOKEN_REFRESHED", "MFA_CHALLENGE_VERIFIED"].includes(event)) {
        setTimeout(() => {
          continueAfterAuthentication(session).catch((error) => {
            showMfaStep("error", error.message || "認証を確認できませんでした。");
            mfaMessage.classList.add("error");
          });
        }, 0);
      }
    });
  } catch (error) {
    authSetup.hidden = false;
    showAuthMessage("認証設定を読み込めませんでした。設定値を確認してください。", true);
    console.error("Supabase initialization failed:", error);
  }
} else {
  authSetup.hidden = false;
  authSubmit.disabled = true;
  if (!authConfig?.url || !authConfig?.anonKey) {
    showAuthMessage("Supabaseの認証設定がまだ完了していません。", true);
  } else {
    showAuthMessage("認証ライブラリを読み込めませんでした。ネットワーク接続を確認してください。", true);
  }
}

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!authClient) {
    showAuthMessage("Supabaseの認証設定を完了してからお試しください。", true);
    return;
  }
  const email = document.getElementById("authEmail").value.trim();
  const password = authPassword.value;
  authSubmit.disabled = true;
  showAuthMessage("");
  try {
    if (authMode === "signup") {
      const { data, error } = await authClient.auth.signUp({ email, password });
      if (error) throw error;
      if (!data.session) showAuthMessage("確認メールを送信しました。メール内のリンクで登録を完了してください。");
    } else {
      const { error } = await authClient.auth.signInWithPassword({ email, password });
      if (error) throw error;
    }
  } catch (error) {
    showAuthMessage(error.message || "認証に失敗しました。入力内容を確認してください。", true);
  } finally {
    authSubmit.disabled = false;
  }
});

document.querySelectorAll("[data-oauth-provider]").forEach((button) => {
  button.addEventListener("click", async () => {
    if (!authClient) {
      showAuthMessage("Supabaseの認証設定を完了してからお試しください。", true);
      return;
    }
    const oauthProvider = {
      google: { provider: "google", label: "Google" },
      apple: { provider: "apple", label: "Apple" },
      microsoft: { provider: "azure", label: "Microsoft", scopes: "email" },
    }[button.dataset.oauthProvider];
    if (!oauthProvider) {
      showAuthMessage("認証プロバイダーの設定を確認してください。", true);
      return;
    }
    button.disabled = true;
    showAuthMessage("");
    try {
      const options = { redirectTo: window.location.origin };
      if (oauthProvider.scopes) options.scopes = oauthProvider.scopes;
      const { error } = await authClient.auth.signInWithOAuth({
        provider: oauthProvider.provider,
        options,
      });
      if (error) throw error;
    } catch (error) {
      showAuthMessage(`${oauthProvider.label}で認証できませんでした: ${error.message}`, true);
      button.disabled = false;
    }
  });
});

mfaForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const code = document.getElementById("mfaCode").value.trim();
  if (!/^\d{6}$/.test(code) || !mfaFactorId) {
    mfaMessage.textContent = "認証アプリの6桁コードを入力してください。";
    mfaMessage.classList.add("error");
    return;
  }
  mfaSubmit.disabled = true;
  mfaMessage.textContent = "";
  try {
    if (mfaFlowMode === "setup") {
      const { data: challenge, error: challengeError } = await authClient.auth.mfa.challenge({ factorId: mfaFactorId });
      if (challengeError) throw challengeError;
      mfaChallengeId = challenge.id;
    }
    const { error } = await authClient.auth.mfa.verify({
      factorId: mfaFactorId,
      challengeId: mfaChallengeId,
      code,
    });
    if (error) throw error;
    document.getElementById("mfaCode").value = "";
    const { data, error: sessionError } = await authClient.auth.getSession();
    if (sessionError) throw sessionError;
    if (!data.session) throw new Error("認証セッションを取得できませんでした。再度ログインしてください。");
    await continueAfterAuthentication(data.session);
  } catch (error) {
    mfaMessage.textContent = error.message || "認証コードを確認できませんでした。";
    mfaMessage.classList.add("error");
  } finally {
    mfaSubmit.disabled = false;
  }
});

forgotPassword.addEventListener("click", async () => {
  if (!authClient) {
    showAuthMessage("Supabaseの認証設定を完了してからお試しください。", true);
    return;
  }
  const email = document.getElementById("authEmail").value.trim();
  if (!email) {
    showAuthMessage("先にメールアドレスを入力してください。", true);
    document.getElementById("authEmail").focus();
    return;
  }
  try {
    const { error } = await authClient.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    if (error) throw error;
    showAuthMessage("パスワード再設定用のメールを送信しました。");
  } catch (error) {
    showAuthMessage(error.message || "再設定メールを送信できませんでした。", true);
  }
});

document.getElementById("signOut").addEventListener("click", async () => {
  if (!authClient) return;
  if (!confirmDiscardHandwritingChanges()) return;
  const { error } = await authClient.auth.signOut();
  if (error) setSyncStatus(`ログアウトできませんでした: ${error.message}`, true);
});

function updateDeleteAccountSubmitState() {
  confirmDeleteAccount.disabled =
    deleteAccountPhrase.value.trim() !== "退会する" ||
    !/^\d{6}$/.test(deleteAccountTotp.value.trim());
}

function setDeleteAccountMessage(message, isError = false) {
  deleteAccountMessage.textContent = message;
  deleteAccountMessage.classList.toggle("error", isError);
}

document.querySelectorAll("[data-open-delete-account]").forEach((button) => {
  button.addEventListener("click", () => {
    if (!authClient || !currentUser) {
      showAuthMessage("ログイン後に退会手続きを行ってください。", true);
      return;
    }
    deleteAccountForm.reset();
    setDeleteAccountMessage("");
    updateDeleteAccountSubmitState();
    deleteAccountModal.showModal();
    deleteAccountPhrase.focus();
  });
});

deleteAccountPhrase.addEventListener("input", updateDeleteAccountSubmitState);
deleteAccountTotp.addEventListener("input", updateDeleteAccountSubmitState);
cancelDeleteAccount.addEventListener("click", () => deleteAccountModal.close());
closeDeleteAccount.addEventListener("click", () => deleteAccountModal.close());
deleteAccountModal.addEventListener("close", () => {
  deleteAccountForm.reset();
  setDeleteAccountMessage("");
  updateDeleteAccountSubmitState();
});

deleteAccountForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!authClient || !currentUser) {
    setDeleteAccountMessage("ログイン状態を確認できません。再度ログインしてください。", true);
    return;
  }
  if (deleteAccountPhrase.value.trim() !== "退会する" || !/^\d{6}$/.test(deleteAccountTotp.value.trim())) {
    setDeleteAccountMessage("確認文字列と認証アプリの6桁コードを入力してください。", true);
    updateDeleteAccountSubmitState();
    return;
  }

  const deletingUserId = currentUser.id;
  const code = deleteAccountTotp.value.trim();
  confirmDeleteAccount.disabled = true;
  cancelDeleteAccount.disabled = true;
  closeDeleteAccount.disabled = true;
  setDeleteAccountMessage("認証を確認して退会処理を実行しています…");

  try {
    const { data: factorData, error: factorError } = await authClient.auth.mfa.listFactors();
    if (factorError) throw factorError;
    const verifiedFactor = factorData.totp?.find((factor) => factor.status === "verified");
    if (!verifiedFactor) throw new Error("認証アプリの二段階認証が設定されていません。");

    const { data: challenge, error: challengeError } = await authClient.auth.mfa.challenge({
      factorId: verifiedFactor.id,
    });
    if (challengeError) throw challengeError;

    const { error: verifyError } = await authClient.auth.mfa.verify({
      factorId: verifiedFactor.id,
      challengeId: challenge.id,
      code,
    });
    if (verifyError) throw verifyError;

    const { data: sessionData, error: sessionError } = await authClient.auth.getSession();
    if (sessionError) throw sessionError;
    if (!sessionData.session || sessionData.session.user.id !== deletingUserId) {
      throw new Error("認証セッションが変わりました。再度ログインしてください。");
    }

    const { data: assurance, error: assuranceError } = await authClient.auth.mfa.getAuthenticatorAssuranceLevel();
    if (assuranceError) throw assuranceError;
    if (assurance.currentLevel !== "aal2") {
      throw new Error("二段階認証を確認できません。もう一度お試しください。");
    }

    const { data: deletion, error: deletionError } = await authClient.functions.invoke("delete-account", {
      headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
    });
    if (deletionError) throw deletionError;
    if (deletion?.deleted !== true) throw new Error("アカウント削除の完了を確認できませんでした。");

    deleteAccountModal.close();
    const { error: signOutError } = await authClient.auth.signOut({ scope: "local" });
    if (signOutError) {
      console.error("Local sign-out failed after account deletion:", signOutError);
      setSyncStatus("退会とデータ削除は完了しましたが、この端末のログアウトに失敗しました。ブラウザーを閉じてください。", true);
      return;
    }
    showAuthMessage("退会とアプリ内データの削除が完了しました。");
  } catch (error) {
    console.error("Account deletion failed:", error);
    setDeleteAccountMessage(`退会処理に失敗しました: ${error.message || "時間をおいて再度お試しください。"}`, true);
    deleteAccountTotp.value = "";
  } finally {
    cancelDeleteAccount.disabled = false;
    closeDeleteAccount.disabled = false;
    updateDeleteAccountSubmitState();
  }
});

document.getElementById("mfaSignOut").addEventListener("click", async () => {
  if (!authClient) return;
  const { error } = await authClient.auth.signOut();
  if (error) {
    mfaMessage.textContent = `ログアウトできませんでした: ${error.message}`;
    mfaMessage.classList.add("error");
  }
});

renderDate();
