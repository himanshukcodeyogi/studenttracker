var adminToken = null;

function initAdmin() {
  adminToken = localStorage.getItem("adminToken");
  if (adminToken) {
    showAdminDashboard();
  }
}

function adminLogin() {
  var password = document.getElementById("adminPassword").value.trim();
  var errorMsg = document.getElementById("adminError");
  var loginBtn = document.getElementById("adminLoginBtn");

  errorMsg.classList.remove("visible");
  loginBtn.disabled = true;
  loginBtn.textContent = "Logging in...";

  callApi("adminLogin", { password: password })
    .then(function (result) {
      adminToken = result.token;
      localStorage.setItem("adminToken", adminToken);
      showAdminDashboard();
    })
    .catch(function (err) {
      errorMsg.textContent = err.message;
      errorMsg.classList.add("visible");
      loginBtn.disabled = false;
      loginBtn.textContent = "Log In";
    });
}

function adminLogout() {
  adminToken = null;
  localStorage.removeItem("adminToken");
  document.getElementById("adminLoginSection").style.display = "block";
  document.getElementById("adminDashboard").style.display = "none";
}

function showAdminDashboard() {
  document.getElementById("adminLoginSection").style.display = "none";
  document.getElementById("adminDashboard").style.display = "block";
  loadAdminData();
}

function loadAdminData() {
  document.getElementById("adminLoading").style.display = "block";
  document.getElementById("adminContent").style.display = "none";

  callApi("adminGetAll", { token: adminToken })
    .then(function (result) {
      renderAdminDashboard(result.students, result.progress, result.tasks);
      document.getElementById("adminLoading").style.display = "none";
      document.getElementById("adminContent").style.display = "block";
    })
    .catch(function (err) {
      if (err.message === "Invalid admin session.") {
        adminLogout();
        return;
      }
      document.getElementById("adminLoading").innerHTML = '<p style="color:#e63946;">' + err.message + '</p>';
    });
}

function renderAdminDashboard(students, progressList, tasks) {
  tasks.sort(function (a, b) { return a.order - b.order; });

  // Build progress lookup: progressByStudent[email][taskId] = progressObj
  var progressByStudent = {};
  progressList.forEach(function (p) {
    if (!progressByStudent[p.email]) progressByStudent[p.email] = {};
    progressByStudent[p.email][p.taskId] = p;
  });

  // Overall stats
  var totalCompleted = 0;
  var totalPossible = students.length * tasks.length;
  var totalTime = 0;
  var completedCount = 0;

  progressList.forEach(function (p) {
    if (p.status === "completed") {
      totalCompleted++;
      totalTime += p.accumulatedTime || 0;
      completedCount++;
    }
  });

  var overallPct = totalPossible > 0 ? Math.round((totalCompleted / totalPossible) * 100) : 0;
  var avgTime = completedCount > 0 ? totalTime / completedCount : 0;

  document.getElementById("statCompletion").textContent = overallPct + "%";
  document.getElementById("statStudents").textContent = students.length;
  document.getElementById("statAvgTime").textContent = minsToHHMMSS(avgTime);

  var wrap = document.getElementById("matrixWrap");
  wrap.innerHTML = buildMatrixTable(students, tasks, progressByStudent)
                 + buildMobileCards(students, tasks, progressByStudent);
}

function buildMatrixTable(students, tasks, progressByStudent) {
  var html = '<div class="matrix-desktop"><table class="matrix-table"><thead><tr>';
  html += '<th>Student</th>';
  tasks.forEach(function (t) {
    html += '<th>' + escapeHtml(t.taskName) + '<br><span class="min-label">min: ' + t.minDuration + ' min</span></th>';
  });
  html += '<th>Total Time</th><th>Completed</th></tr></thead><tbody>';

  students.forEach(function (student) {
    var sp = progressByStudent[student.email] || {};
    var studentTotalTime = 0;
    var studentCompleted = 0;

    html += '<tr>';
    html += '<td class="student-cell"><strong>' + escapeHtml(student.name) + '</strong><br>'
          + '<span class="student-email">' + escapeHtml(student.email) + '</span></td>';

    tasks.forEach(function (task) {
      var p = sp[task.taskId];
      var status = p ? p.status : "not started";
      if (p && p.status === "completed") { studentCompleted++; studentTotalTime += p.accumulatedTime || 0; }
      else if (p && (p.status === "in-progress" || p.status === "paused")) { studentTotalTime += p.accumulatedTime || 0; }

      html += '<td class="task-cell">';
      html += '<span class="status-badge status-' + status.replace(" ", "-") + '">' + status + '</span>';
      if (p && p.accumulatedTime > 0) html += '<div class="cell-time">' + minsToHHMMSS(p.accumulatedTime) + '</div>';
      if (p && p.completedAt) html += '<div class="cell-date">' + formatDate(p.completedAt) + '</div>';
      else if (p && p.startedAt) html += '<div class="cell-date">started: ' + formatDate(p.startedAt) + '</div>';
      html += '</td>';
    });

    var pct = tasks.length > 0 ? Math.round((studentCompleted / tasks.length) * 100) : 0;
    html += '<td class="total-time-cell">' + minsToHHMMSS(studentTotalTime) + '</td>';
    html += '<td class="pct-cell"><div class="mini-bar-wrap"><div class="mini-bar" style="width:' + pct + '%"></div></div>'
          + '<span>' + studentCompleted + '/' + tasks.length + ' (' + pct + '%)</span></td>';
    html += '</tr>';
  });

  html += '</tbody></table></div>';
  return html;
}

function buildMobileCards(students, tasks, progressByStudent) {
  var html = '<div class="mobile-cards">';

  students.forEach(function (student) {
    var sp = progressByStudent[student.email] || {};
    var studentTotalTime = 0;
    var studentCompleted = 0;

    tasks.forEach(function (task) {
      var p = sp[task.taskId];
      if (p && p.status === "completed") { studentCompleted++; studentTotalTime += p.accumulatedTime || 0; }
      else if (p && (p.status === "in-progress" || p.status === "paused")) { studentTotalTime += p.accumulatedTime || 0; }
    });

    var pct = tasks.length > 0 ? Math.round((studentCompleted / tasks.length) * 100) : 0;

    html += '<div class="student-card">';
    html += '<div class="card-header">'
          + '<div><div class="card-name">' + escapeHtml(student.name) + '</div>'
          + '<div class="card-email">' + escapeHtml(student.email) + '</div></div>'
          + '<div class="card-time">' + minsToHHMMSS(studentTotalTime) + '</div>'
          + '</div>';
    html += '<div class="card-bar-wrap"><div class="card-bar" style="width:' + pct + '%"></div></div>';
    html += '<div class="card-pct">' + studentCompleted + ' / ' + tasks.length + ' tasks (' + pct + '%)</div>';
    html += '<div class="card-tasks">';

    tasks.forEach(function (task) {
      var p = sp[task.taskId];
      var status = p ? p.status : "not started";
      html += '<div class="card-task-row">';
      html += '<span class="card-task-name">' + escapeHtml(task.taskName) + '</span>';
      html += '<span class="status-badge status-' + status.replace(" ", "-") + '">' + status + '</span>';
      if (p && p.accumulatedTime > 0) html += '<span class="card-task-time">' + minsToHHMMSS(p.accumulatedTime) + '</span>';
      html += '</div>';
    });

    html += '</div></div>';
  });

  html += '</div>';
  return html;
}

function minsToHHMMSS(minutes) {
  var totalSeconds = Math.floor((minutes || 0) * 60);
  var h = Math.floor(totalSeconds / 3600);
  var m = Math.floor((totalSeconds % 3600) / 60);
  var s = totalSeconds % 60;
  return pad2(h) + ":" + pad2(m) + ":" + pad2(s);
}

function pad2(n) { return n < 10 ? "0" + n : "" + n; }

function formatDate(isoStr) {
  if (!isoStr) return "";
  var d = new Date(isoStr);
  return d.toLocaleDateString() + " " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function escapeHtml(str) {
  var div = document.createElement("div");
  div.textContent = str || "";
  return div.innerHTML;
}

document.addEventListener("DOMContentLoaded", initAdmin);
