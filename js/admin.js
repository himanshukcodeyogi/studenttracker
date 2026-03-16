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
      document.getElementById("adminLoading").innerHTML = '<p style="color: #e63946;">' + err.message + '</p>';
    });
}

function renderAdminDashboard(students, progressList, tasks) {
  // Build task lookup
  var taskMap = {};
  tasks.forEach(function (t) {
    taskMap[t.taskId] = t;
  });
  tasks.sort(function (a, b) { return a.order - b.order; });

  // Build progress by student
  var progressByStudent = {};
  progressList.forEach(function (p) {
    if (!progressByStudent[p.email]) progressByStudent[p.email] = {};
    progressByStudent[p.email][p.taskId] = p;
  });

  // Calculate stats
  var totalCompleted = 0;
  var totalTime = 0;
  var taskCompletionTimes = {};

  progressList.forEach(function (p) {
    if (p.status === "completed") {
      totalCompleted++;
      totalTime += p.accumulatedTime || 0;
      if (!taskCompletionTimes[p.taskId]) taskCompletionTimes[p.taskId] = [];
      taskCompletionTimes[p.taskId].push(p.accumulatedTime || 0);
    }
  });

  var totalPossible = students.length * tasks.length;
  var overallPct = totalPossible > 0 ? Math.round((totalCompleted / totalPossible) * 100) : 0;
  var avgTime = totalCompleted > 0 ? (totalTime / totalCompleted) : 0;

  // Render stats
  document.getElementById("statCompletion").textContent = overallPct + "%";
  document.getElementById("statStudents").textContent = students.length;
  document.getElementById("statAvgTime").textContent = formatAdminDuration(avgTime);

  // Render student table
  var tbody = document.getElementById("studentTableBody");
  tbody.innerHTML = "";

  students.forEach(function (student) {
    var sp = progressByStudent[student.email] || {};
    var completed = 0;
    var timeSpent = 0;

    Object.keys(sp).forEach(function (taskId) {
      if (sp[taskId].status === "completed") {
        completed++;
        timeSpent += sp[taskId].accumulatedTime || 0;
      }
    });

    var pct = tasks.length > 0 ? Math.round((completed / tasks.length) * 100) : 0;

    // Student summary row
    var tr = document.createElement("tr");
    tr.className = "clickable";
    tr.setAttribute("data-email", student.email);
    tr.onclick = function () { toggleStudentDetails(student.email); };
    tr.innerHTML =
      '<td><strong>' + escapeHtml(student.name) + '</strong><br><span style="color:#999;font-size:12px;">' + escapeHtml(student.email) + '</span></td>' +
      '<td>' + completed + ' / ' + tasks.length + ' (' + pct + '%)</td>' +
      '<td>' + formatAdminDuration(timeSpent) + '</td>';
    tbody.appendChild(tr);

    // Student detail row (hidden)
    var detailTr = document.createElement("tr");
    detailTr.className = "student-details";
    detailTr.id = "details-" + student.email;
    var detailTd = document.createElement("td");
    detailTd.colSpan = 3;

    var detailHTML = '<table class="detail-table"><tr><th>Task</th><th>Status</th><th>Time Spent</th></tr>';
    tasks.forEach(function (task) {
      var tp = sp[task.taskId];
      var status = tp ? tp.status : "not started";
      var time = tp ? formatAdminDuration(tp.accumulatedTime || 0) : "-";
      var statusColor = status === "completed" ? "#2ec4b6" : status === "in-progress" ? "#4361ee" : status === "paused" ? "#f4a261" : "#adb5bd";
      detailHTML += '<tr><td>' + escapeHtml(task.taskName) + '</td>' +
        '<td><span style="color:' + statusColor + ';font-weight:600;">' + status + '</span></td>' +
        '<td>' + time + '</td></tr>';
    });
    detailHTML += '</table>';

    detailTd.innerHTML = detailHTML;
    detailTr.appendChild(detailTd);
    tbody.appendChild(detailTr);
  });
}

function toggleStudentDetails(email) {
  var el = document.getElementById("details-" + email);
  if (el) {
    el.classList.toggle("visible");
  }
}

function formatAdminDuration(minutes) {
  if (!minutes || minutes <= 0) return "0m";
  var hrs = Math.floor(minutes / 60);
  var mins = Math.round(minutes % 60);
  if (hrs > 0) return hrs + "h " + mins + "m";
  return mins + "m";
}

function escapeHtml(str) {
  var div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

document.addEventListener("DOMContentLoaded", initAdmin);
