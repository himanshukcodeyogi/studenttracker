function getSession() {
  var email = localStorage.getItem("email");
  var token = localStorage.getItem("token");
  var name = localStorage.getItem("name");
  if (!email || !token) return null;
  return { email: email, token: token, name: name };
}

function saveSession(email, token, name) {
  localStorage.setItem("email", email);
  localStorage.setItem("token", token);
  localStorage.setItem("name", name);
}

function clearSession() {
  localStorage.removeItem("email");
  localStorage.removeItem("token");
  localStorage.removeItem("name");
}

function checkAuth() {
  var session = getSession();
  if (!session) {
    window.location.href = "index.html";
    return null;
  }
  return session;
}

function login(email, password) {
  return callApi("login", { email: email, password: password })
    .then(function (result) {
      saveSession(result.email, result.token, result.name);
      return result;
    });
}

function logout() {
  var session = getSession();
  if (!session) {
    clearSession();
    window.location.href = "index.html";
    return Promise.resolve();
  }

  return callApi("logout", { email: session.email, token: session.token })
    .catch(function () { })
    .then(function () {
      clearSession();
      window.location.href = "index.html";
    });
}
