var session = null;
var tasks = [];
var progress = {};
var timerInterval = null;

function init() {
  session = checkAuth();
  if (!session) return;

  document.getElementById("studentName").textContent = session.name;

  loadDashboard();
}

function loadDashboard() {
  showLoading(true);

  Promise.all([
    callApi("getTasks", { email: session.email, token: session.token }),
    callApi("getProgress", { email: session.email, token: session.token })
  ])
    .then(function (results) {
      tasks = results[0].tasks;
      progress = {};
      results[1].progress.forEach(function (p) {
        progress[p.taskId] = p;
      });
      renderTasks();
      showLoading(false);
    })
    .catch(function (err) {
      if (err.message === "Invalid session.") {
        clearSession();
        window.location.href = "index.html";
        return;
      }
      showError(err.message);
      showLoading(false);
    });
}

function showLoading(show) {
  document.getElementById("loadingState").style.display = show ? "block" : "none";
  document.getElementById("dashboardContent").style.display = show ? "none" : "block";
}

function showError(msg) {
  var el = document.getElementById("dashboardError");
  el.textContent = msg;
  el.className = "error-msg visible";
  setTimeout(function () { el.classList.remove("visible"); }, 5000);
}

function showWarning(msg) {
  var el = document.getElementById("dashboardError");
  el.textContent = msg;
  el.className = "error-msg warning visible";
  setTimeout(function () { el.classList.remove("visible"); }, 5000);
}

function renderTasks() {
  var list = document.getElementById("taskList");
  list.innerHTML = "";

  var completedCount = 0;
  var foundActive = false;

  tasks.forEach(function (task) {
    var p = progress[task.taskId];
    var status = p ? p.status : "locked";

    if (status === "completed") {
      completedCount++;
    }

    // The first non-completed task is the active one
    if (status !== "completed" && !foundActive) {
      if (!p) status = "ready"; // Not started yet, but unlocked
      foundActive = true;
    } else if (status !== "completed" && foundActive) {
      status = "locked";
    }

    var li = document.createElement("li");
    li.className = "task-item " + getTaskClass(status);
    li.innerHTML = buildTaskHTML(task, status, p);
    list.appendChild(li);
  });

  // Update progress bar
  var pct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;
  document.getElementById("progressFill").style.width = pct + "%";
  document.getElementById("progressLabel").textContent = completedCount + " of " + tasks.length + " tasks completed (" + pct + "%)";

  // Start timer if a task is in-progress
  startTimerIfNeeded();
}

function getTaskClass(status) {
  if (status === "completed") return "completed";
  if (status === "in-progress") return "active";
  if (status === "paused") return "paused";
  if (status === "ready") return "active";
  return "locked";
}

function getIconHTML(status) {
  if (status === "completed") return '<div class="task-icon completed">&#10003;</div>';
  if (status === "in-progress") return '<div class="task-icon active">&#9654;</div>';
  if (status === "paused") return '<div class="task-icon paused">&#10074;&#10074;</div>';
  if (status === "ready") return '<div class="task-icon active">&#9679;</div>';
  return '<div class="task-icon locked">&#128274;</div>';
}

function formatDuration(minutes) {
  var totalSeconds = Math.floor(minutes * 60);
  var hrs = Math.floor(totalSeconds / 3600);
  var mins = Math.floor((totalSeconds % 3600) / 60);
  var secs = totalSeconds % 60;
  return pad(hrs) + ":" + pad(mins) + ":" + pad(secs);
}

function buildTaskHTML(task, status, p) {
  var icon = getIconHTML(status);
  var meta = "Min: " + task.minDuration + " min";

  if (status === "completed" && p) {
    meta = "Completed in " + formatDuration(p.accumulatedTime);
  }

  var actions = "";

  if (status === "ready") {
    actions = '<button class="btn btn-primary btn-sm" onclick="startTask(\'' + task.taskId + '\')">Start</button>';
  } else if (status === "in-progress") {
    actions =
      '<span class="timer-display" id="timer-' + task.taskId + '">00:00</span>' +
      '<button class="btn btn-warning btn-sm" onclick="pauseTask(\'' + task.taskId + '\')">Pause</button>' +
      '<button class="btn btn-success btn-sm" id="complete-' + task.taskId + '" onclick="completeTask(\'' + task.taskId + '\')">Complete</button>';
  } else if (status === "paused") {
    actions =
      '<span class="timer-display paused" id="timer-' + task.taskId + '">' + formatDuration(p.accumulatedTime) + '</span>' +
      '<button class="btn btn-primary btn-sm" onclick="resumeTask(\'' + task.taskId + '\')">Resume</button>' +
      '<button class="btn btn-success btn-sm" id="complete-' + task.taskId + '" onclick="completeTask(\'' + task.taskId + '\')">Complete</button>';
  }

  return icon +
    '<div class="task-body"><div class="task-name">' + task.taskName + '</div><div class="task-meta">' + meta + '</div></div>' +
    '<div class="task-actions">' + actions + '</div>';
}

function startTimerIfNeeded() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }

  var activeTask = null;
  var activeProgress = null;

  for (var i = 0; i < tasks.length; i++) {
    var p = progress[tasks[i].taskId];
    if (p && p.status === "in-progress") {
      activeTask = tasks[i];
      activeProgress = p;
      break;
    }
  }

  if (!activeTask || !activeProgress) return;

  var lastResumed = new Date(activeProgress.lastResumedAt).getTime();
  var accumulated = activeProgress.accumulatedTime || 0;

  timerInterval = setInterval(function () {
    var now = Date.now();
    var currentSegment = (now - lastResumed) / 60000;
    var totalMinutes = accumulated + currentSegment;

    var timerEl = document.getElementById("timer-" + activeTask.taskId);
    if (timerEl) {
      timerEl.textContent = formatTimerDisplay(totalMinutes);
    }

  }, 1000);
}

function formatTimerDisplay(minutes) {
  var totalSeconds = Math.floor(minutes * 60);
  var hrs = Math.floor(totalSeconds / 3600);
  var mins = Math.floor((totalSeconds % 3600) / 60);
  var secs = totalSeconds % 60;
  return pad(hrs) + ":" + pad(mins) + ":" + pad(secs);
}

function pad(n) {
  return n < 10 ? "0" + n : "" + n;
}

// ---- Task Actions ----

function startTask(taskId) {
  disableActions();
  callApi("startTask", { email: session.email, token: session.token, taskId: taskId })
    .then(function (result) {
      progress[taskId] = {
        taskId: taskId,
        status: "in-progress",
        startedAt: result.startedAt,
        accumulatedTime: 0,
        lastResumedAt: result.lastResumedAt
      };
      renderTasks();
    })
    .catch(function (err) {
      showError(err.message);
      enableActions();
    });
}

function pauseTask(taskId) {
  disableActions();
  callApi("pauseTask", { email: session.email, token: session.token, taskId: taskId })
    .then(function (result) {
      progress[taskId].status = "paused";
      progress[taskId].accumulatedTime = result.accumulatedTime;
      progress[taskId].lastResumedAt = null;
      renderTasks();
    })
    .catch(function (err) {
      showError(err.message);
      enableActions();
    });
}

function resumeTask(taskId) {
  disableActions();
  callApi("resumeTask", { email: session.email, token: session.token, taskId: taskId })
    .then(function (result) {
      progress[taskId].status = "in-progress";
      progress[taskId].lastResumedAt = result.lastResumedAt;
      renderTasks();
    })
    .catch(function (err) {
      showError(err.message);
      enableActions();
    });
}

function completeTask(taskId) {
  // Client-side time check before hitting the server
  var task = null;
  for (var i = 0; i < tasks.length; i++) {
    if (tasks[i].taskId === taskId) { task = tasks[i]; break; }
  }
  var p = progress[taskId];
  if (task && p) {
    var accumulated = p.accumulatedTime || 0;
    if (p.status === "in-progress" && p.lastResumedAt) {
      accumulated += (Date.now() - new Date(p.lastResumedAt).getTime()) / 60000;
    }
    if (accumulated < task.minDuration) {
      var secsLeft = Math.ceil((task.minDuration - accumulated) * 60);
      var mins = Math.floor(secsLeft / 60);
      var secs = secsLeft % 60;
      var timeStr = mins > 0 ? mins + " min " + (secs > 0 ? secs + " sec" : "") : secs + " sec";
      showWarning("Abhi complete nahi kar sakte. " + timeStr.trim() + " aur baaki hai.");
      return;
    }
  }

  disableActions();
  callApi("completeTask", { email: session.email, token: session.token, taskId: taskId })
    .then(function (result) {
      progress[taskId].status = "completed";
      progress[taskId].completedAt = result.completedAt;
      progress[taskId].accumulatedTime = result.accumulatedTime;
      renderTasks();
    })
    .catch(function (err) {
      showError(err.message);
      enableActions();
    });
}

function disableActions() {
  var btns = document.querySelectorAll(".task-actions .btn");
  btns.forEach(function (btn) { btn.disabled = true; });
}

function enableActions() {
  var btns = document.querySelectorAll(".task-actions .btn");
  btns.forEach(function (btn) { btn.disabled = false; });
}

// ---- Init ----

document.addEventListener("DOMContentLoaded", init);
