const element = (id) => document.getElementById(id);
const search = element("search");
const status = element("status");
let jobs = [];
let saved = [];
let busy = false;

async function request(url, options) {
  const response = await fetch(url, options);
  if (response.status === 204) return;
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed.");
  return data;
}

function row(job, inSavedList) {
  const item = document.createElement("li");
  const details = document.createElement("div");
  const title = document.createElement("strong");
  const stipend = document.createElement("small");
  title.textContent = job.title;
  stipend.textContent = "₹" + job.stipend.toLocaleString("en-IN") + " per month";
  details.append(title, job.company + " · " + job.location, stipend);

  const button = document.createElement("button");
  const alreadySaved = saved.some((entry) => entry.id === job.id);
  button.textContent = inSavedList ? "Remove" : alreadySaved ? "Saved" : "Save";
  button.setAttribute("aria-label", button.textContent + " " + job.title);
  button.disabled = busy || (!inSavedList && alreadySaved);
  button.onclick = () => changeSaved(job, inSavedList);
  item.append(details, button);
  return item;
}

function render() {
  const query = search.value.trim().toLowerCase();
  const matches = jobs.filter((job) =>
    [job.title, job.company, job.location].some((field) => field.toLowerCase().includes(query))
  );
  element("jobs").replaceChildren(...matches.map((job) => row(job, false)));
  element("saved").replaceChildren(...saved.map((job) => row(job, true)));
  element("no-results").hidden = matches.length > 0;
  element("saved-empty").hidden = saved.length > 0;
}

async function changeSaved(job, removing) {
  busy = true;
  render();
  try {
    if (removing) {
      await request("/api/saved/" + encodeURIComponent(job.id), { method: "DELETE" });
      saved = saved.filter((entry) => entry.id !== job.id);
    } else {
      const added = await request("/api/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: job.id })
      });
      saved.push(added);
    }
    status.textContent = job.title + (removing ? " removed." : " saved.");
  } catch (error) {
    status.textContent = "Could not update saved jobs. " + error.message;
  } finally {
    busy = false;
    render();
  }
}

try {
  [jobs, saved] = await Promise.all([request("/api/jobs"), request("/api/saved")]);
  status.textContent = "";
  render();
  search.addEventListener("input", render);
} catch (error) {
  status.textContent = "Could not load the board. Refresh to retry. " + error.message;
}
