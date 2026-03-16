function callApi(action, data) {
  if (APPS_SCRIPT_URL === "YOUR_APPS_SCRIPT_URL_HERE") {
    return Promise.reject(new Error("Please set the Apps Script URL in js/config.js"));
  }

  var payload = Object.assign({ action: action }, data || {});

  return fetch(APPS_SCRIPT_URL, {
    method: "POST",
    redirect: "follow",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify(payload)
  })
    .then(function (response) {
      return response.json();
    })
    .then(function (result) {
      if (!result.success) {
        throw new Error(result.error || "Unknown error");
      }
      return result;
    });
}
