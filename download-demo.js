function formatLocalDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const demoToday = formatLocalDate(new Date());

document.querySelectorAll(".task-demo-form input[name='date']").forEach((input) => {
  input.value = demoToday;
});

document.querySelectorAll(".task-demo-form").forEach((form) => {
  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const device = form.closest(".task-demo-device");
    const list = device.querySelector(".task-demo-list");
    const feedback = device.querySelector(".task-demo-feedback");
    const title = form.elements.title.value.trim();
    const subject = form.elements.subject.value;
    const minutes = form.elements.minutes.value;
    const date = form.elements.date.value;
    const dateLabel = new Intl.DateTimeFormat("ja-JP", {
      month: "numeric",
      day: "numeric",
    }).format(new Date(`${date}T00:00:00`));

    const task = document.createElement("li");
    const status = document.createElement("span");
    status.className = "demo-check demo-check-pending";
    status.setAttribute("aria-hidden", "true");

    const taskTitle = document.createElement("span");
    taskTitle.textContent = title;

    const taskDetails = document.createElement("small");
    taskDetails.textContent = `${subject}・${minutes}分・${dateLabel}`;

    task.append(status, taskTitle, taskDetails);
    list.prepend(task);

    device.querySelector("[data-demo-count]").textContent = list.children.length;
    feedback.textContent = `「${title}」をデモ画面に追加しました。`;

    const details = form.closest("details");
    details.open = false;
    form.reset();
    form.elements.date.value = demoToday;
    details.querySelector("summary").focus();
  });
});
