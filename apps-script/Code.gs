// ============================================================
// Student Todo Tracker — Google Apps Script Backend
// ============================================================
// Deploy as: Web App → Execute as me → Anyone can access
// ============================================================

var ADMIN_PASSWORD = "admin123"; // Change this to your desired admin password
var ADMIN_SESSION_TOKEN = null;

// ---- Time Helpers ----

function minutesToHHMMSS(minutes) {
  var totalSeconds = Math.floor(minutes * 60);
  var h = Math.floor(totalSeconds / 3600);
  var m = Math.floor((totalSeconds % 3600) / 60);
  var s = totalSeconds % 60;
  return pad2(h) + ":" + pad2(m) + ":" + pad2(s);
}

function hhmmssToMinutes(str) {
  if (!str || str === "" || str === 0) return 0;
  var parts = str.toString().split(":");
  if (parts.length !== 3) return parseFloat(str) || 0; // fallback for old numeric values
  return parseInt(parts[0]) * 60 + parseInt(parts[1]) + parseInt(parts[2]) / 60;
}

function pad2(n) { return n < 10 ? "0" + n : "" + n; }

// ---- Sheet Helpers ----

function getSheet(name) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sheet) {
    throw new Error('Sheet "' + name + '" not found. Check that the tab is named exactly "' + name + '".');
  }
  return sheet;
}

function findStudentRow(email) {
  var sheet = getSheet("Students");
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (data[i][0].toString().toLowerCase() === email.toLowerCase()) {
      return { row: i + 1, data: data[i] };
    }
  }
  return null;
}

function validateSession(email, token) {
  var student = findStudentRow(email);
  if (!student) return false;
  var storedToken = student.data[3];
  return storedToken === token && token !== "";
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ---- Entry Points ----

function doGet(e) {
  return jsonResponse({ status: "ok", message: "Student Tracker API is running." });
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    var action = body.action;

    switch (action) {
      case "login":       return handleLogin(body);
      case "logout":      return handleLogout(body);
      case "getTasks":    return handleGetTasks(body);
      case "getProgress": return handleGetProgress(body);
      case "startTask":   return handleStartTask(body);
      case "pauseTask":   return handlePauseTask(body);
      case "resumeTask":  return handleResumeTask(body);
      case "completeTask":return handleCompleteTask(body);
      case "adminLogin":  return handleAdminLogin(body);
      case "adminGetAll": return handleAdminGetAll(body);
      default:
        return jsonResponse({ success: false, error: "Unknown action: " + action });
    }
  } catch (err) {
    return jsonResponse({ success: false, error: err.toString() });
  }
}

// ---- Auth Handlers ----

function handleLogin(body) {
  var email = (body.email || "").trim().toLowerCase();
  var password = (body.password || "").trim();

  if (!email || !password) {
    return jsonResponse({ success: false, error: "Email and password are required." });
  }

  var student = findStudentRow(email);
  if (!student) {
    return jsonResponse({ success: false, error: "Student not found." });
  }

  var storedPassword = student.data[2].toString();
  if (storedPassword !== password) {
    return jsonResponse({ success: false, error: "Incorrect password." });
  }

  // Create session
  var token = Utilities.getUuid();
  var sheet = getSheet("Students");
  sheet.getRange(student.row, 4).setValue(token);          // Session Token
  sheet.getRange(student.row, 5).setValue(new Date());     // Session Timestamp

  return jsonResponse({
    success: true,
    token: token,
    name: student.data[1],
    email: email
  });
}

function handleLogout(body) {
  var email = (body.email || "").trim().toLowerCase();
  var token = body.token || "";

  if (!validateSession(email, token)) {
    return jsonResponse({ success: false, error: "Invalid session." });
  }

  var student = findStudentRow(email);
  var sheet = getSheet("Students");
  sheet.getRange(student.row, 4).setValue("");  // Clear Session Token
  sheet.getRange(student.row, 5).setValue("");  // Clear Session Timestamp

  return jsonResponse({ success: true });
}

// ---- Task Handlers ----

function handleGetTasks(body) {
  if (!validateSession(body.email, body.token)) {
    return jsonResponse({ success: false, error: "Invalid session." });
  }

  var sheet = getSheet("Tasks");
  var data = sheet.getDataRange().getValues();
  var tasks = [];

  for (var i = 1; i < data.length; i++) {
    tasks.push({
      taskId: data[i][0],
      taskName: data[i][1],
      order: data[i][2],
      minDuration: data[i][3]
    });
  }

  tasks.sort(function(a, b) { return a.order - b.order; });
  return jsonResponse({ success: true, tasks: tasks });
}

function handleGetProgress(body) {
  var email = (body.email || "").trim().toLowerCase();
  if (!validateSession(email, body.token)) {
    return jsonResponse({ success: false, error: "Invalid session." });
  }

  var sheet = getSheet("Progress");
  var data = sheet.getDataRange().getValues();
  var progress = [];

  for (var i = 1; i < data.length; i++) {
    if (data[i][0].toString().toLowerCase() === email) {
      progress.push({
        taskId: data[i][1],
        status: data[i][2],
        startedAt: data[i][3] ? new Date(data[i][3]).toISOString() : null,
        completedAt: data[i][4] ? new Date(data[i][4]).toISOString() : null,
        accumulatedTime: hhmmssToMinutes(data[i][5]),
        lastResumedAt: data[i][6] ? new Date(data[i][6]).toISOString() : null
      });
    }
  }

  return jsonResponse({ success: true, progress: progress });
}

function findProgressRow(email, taskId) {
  var sheet = getSheet("Progress");
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (data[i][0].toString().toLowerCase() === email.toLowerCase() &&
        data[i][1].toString() === taskId.toString()) {
      return { row: i + 1, data: data[i] };
    }
  }
  return null;
}

function getNextTaskForStudent(email) {
  var tasksSheet = getSheet("Tasks");
  var tasksData = tasksSheet.getDataRange().getValues();
  var tasks = [];
  for (var i = 1; i < tasksData.length; i++) {
    tasks.push({ taskId: tasksData[i][0], order: tasksData[i][2] });
  }
  tasks.sort(function(a, b) { return a.order - b.order; });

  var progressSheet = getSheet("Progress");
  var progressData = progressSheet.getDataRange().getValues();
  var completed = {};
  for (var j = 1; j < progressData.length; j++) {
    if (progressData[j][0].toString().toLowerCase() === email.toLowerCase() &&
        progressData[j][2] === "completed") {
      completed[progressData[j][1]] = true;
    }
  }

  for (var k = 0; k < tasks.length; k++) {
    if (!completed[tasks[k].taskId]) {
      return tasks[k].taskId;
    }
  }
  return null; // All tasks completed
}

function handleStartTask(body) {
  var email = (body.email || "").trim().toLowerCase();
  if (!validateSession(email, body.token)) {
    return jsonResponse({ success: false, error: "Invalid session." });
  }

  var taskId = body.taskId;
  var nextTask = getNextTaskForStudent(email);

  if (!nextTask) {
    return jsonResponse({ success: false, error: "All tasks are already completed." });
  }
  if (nextTask !== taskId) {
    return jsonResponse({ success: false, error: "You must complete tasks in order. Next task: " + nextTask });
  }

  // Check if already started
  var existing = findProgressRow(email, taskId);
  if (existing) {
    return jsonResponse({ success: false, error: "Task already started." });
  }

  var sheet = getSheet("Progress");
  var now = new Date();
  sheet.appendRow([email, taskId, "in-progress", now, "", "00:00:00", now]);

  return jsonResponse({ success: true, startedAt: now.toISOString(), lastResumedAt: now.toISOString() });
}

function handlePauseTask(body) {
  var email = (body.email || "").trim().toLowerCase();
  if (!validateSession(email, body.token)) {
    return jsonResponse({ success: false, error: "Invalid session." });
  }

  var taskId = body.taskId;
  var progress = findProgressRow(email, taskId);

  if (!progress) {
    return jsonResponse({ success: false, error: "Task not found." });
  }
  if (progress.data[2] !== "in-progress") {
    return jsonResponse({ success: false, error: "Task is not currently in progress." });
  }

  var sheet = getSheet("Progress");
  var lastResumedAt = new Date(progress.data[6]);
  var now = new Date();
  var elapsedMinutes = (now.getTime() - lastResumedAt.getTime()) / 60000;
  var newAccumulated = hhmmssToMinutes(progress.data[5]) + elapsedMinutes;

  sheet.getRange(progress.row, 3).setValue("paused");                        // Status
  sheet.getRange(progress.row, 6).setValue(minutesToHHMMSS(newAccumulated)); // Accumulated Time
  sheet.getRange(progress.row, 7).setValue("");                // Clear Last Resumed At

  return jsonResponse({ success: true, accumulatedTime: newAccumulated });
}

function handleResumeTask(body) {
  var email = (body.email || "").trim().toLowerCase();
  if (!validateSession(email, body.token)) {
    return jsonResponse({ success: false, error: "Invalid session." });
  }

  var taskId = body.taskId;
  var progress = findProgressRow(email, taskId);

  if (!progress) {
    return jsonResponse({ success: false, error: "Task not found." });
  }
  if (progress.data[2] !== "paused") {
    return jsonResponse({ success: false, error: "Task is not paused." });
  }

  var sheet = getSheet("Progress");
  var now = new Date();
  sheet.getRange(progress.row, 3).setValue("in-progress");   // Status
  sheet.getRange(progress.row, 7).setValue(now);              // Last Resumed At

  return jsonResponse({ success: true, lastResumedAt: now.toISOString() });
}

function handleCompleteTask(body) {
  var email = (body.email || "").trim().toLowerCase();
  if (!validateSession(email, body.token)) {
    return jsonResponse({ success: false, error: "Invalid session." });
  }

  var taskId = body.taskId;
  var progress = findProgressRow(email, taskId);

  if (!progress) {
    return jsonResponse({ success: false, error: "Task not found." });
  }

  var status = progress.data[2];
  if (status === "completed") {
    return jsonResponse({ success: false, error: "Task is already completed." });
  }

  // Calculate total accumulated time
  var accumulated = hhmmssToMinutes(progress.data[5]);
  if (status === "in-progress") {
    var lastResumedAt = new Date(progress.data[6]);
    var now = new Date();
    var elapsedMinutes = (now.getTime() - lastResumedAt.getTime()) / 60000;
    accumulated += elapsedMinutes;
  }

  // Validate minimum duration
  var tasksSheet = getSheet("Tasks");
  var tasksData = tasksSheet.getDataRange().getValues();
  var minDuration = 0;
  for (var i = 1; i < tasksData.length; i++) {
    if (tasksData[i][0].toString() === taskId.toString()) {
      minDuration = tasksData[i][3];
      break;
    }
  }

  if (accumulated < minDuration) {
    return jsonResponse({
      success: false,
      error: "Minimum time not met. Need " + minDuration + " minutes, spent " + Math.floor(accumulated) + " minutes."
    });
  }

  var sheet = getSheet("Progress");
  var completedAt = new Date();
  sheet.getRange(progress.row, 3).setValue("completed");                      // Status
  sheet.getRange(progress.row, 5).setValue(completedAt);                      // Completed At
  sheet.getRange(progress.row, 6).setValue(minutesToHHMMSS(accumulated));     // Final Accumulated Time
  sheet.getRange(progress.row, 7).setValue("");                 // Clear Last Resumed At

  return jsonResponse({ success: true, completedAt: completedAt.toISOString(), accumulatedTime: accumulated });
}

// ---- Admin Handlers ----

function handleAdminLogin(body) {
  var password = (body.password || "").trim();

  if (password !== ADMIN_PASSWORD) {
    return jsonResponse({ success: false, error: "Incorrect admin password." });
  }

  var token = Utilities.getUuid();
  // Store admin token in script properties
  PropertiesService.getScriptProperties().setProperty("adminToken", token);

  return jsonResponse({ success: true, token: token });
}

function handleAdminGetAll(body) {
  var token = body.token || "";
  var storedToken = PropertiesService.getScriptProperties().getProperty("adminToken");

  if (!token || token !== storedToken) {
    return jsonResponse({ success: false, error: "Invalid admin session." });
  }

  // Get all students
  var studentsSheet = getSheet("Students");
  var studentsData = studentsSheet.getDataRange().getValues();
  var students = [];
  for (var i = 1; i < studentsData.length; i++) {
    students.push({
      email: studentsData[i][0],
      name: studentsData[i][1]
    });
  }

  // Get all progress
  var progressSheet = getSheet("Progress");
  var progressData = progressSheet.getDataRange().getValues();
  var progress = [];
  for (var j = 1; j < progressData.length; j++) {
    progress.push({
      email: progressData[j][0],
      taskId: progressData[j][1],
      status: progressData[j][2],
      startedAt: progressData[j][3] ? new Date(progressData[j][3]).toISOString() : null,
      completedAt: progressData[j][4] ? new Date(progressData[j][4]).toISOString() : null,
      accumulatedTime: hhmmssToMinutes(progressData[j][5]),
      lastResumedAt: progressData[j][6] ? new Date(progressData[j][6]).toISOString() : null
    });
  }

  // Get all tasks
  var tasksSheet = getSheet("Tasks");
  var tasksData = tasksSheet.getDataRange().getValues();
  var tasks = [];
  for (var k = 1; k < tasksData.length; k++) {
    tasks.push({
      taskId: tasksData[k][0],
      taskName: tasksData[k][1],
      order: tasksData[k][2],
      minDuration: tasksData[k][3]
    });
  }

  return jsonResponse({ success: true, students: students, progress: progress, tasks: tasks });
}
