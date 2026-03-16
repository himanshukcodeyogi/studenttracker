# Setup Guide — Student Todo Tracker

Follow these steps to get the tracker running.

---

## Step 1: Create the Google Sheet

1. Go to [Google Sheets](https://sheets.google.com) and create a new spreadsheet
2. Rename it to "Student Tracker" (or any name you like)

### Create 3 tabs (sheets) at the bottom:

**Tab 1: "Students"** — Add these column headers in Row 1:

| A | B | C | D | E |
|---|---|---|---|---|
| Email | Name | Password | Session Token | Session Timestamp |

Then add some dummy students:

| A | B | C | D | E |
|---|---|---|---|---|
| alice@test.com | Alice Johnson | pass123 | | |
| bob@test.com | Bob Smith | pass456 | | |

**Tab 2: "Progress"** — Add these column headers in Row 1:

| A | B | C | D | E | F | G |
|---|---|---|---|---|---|---|
| Email | Task ID | Status | Started At | Completed At | Accumulated Time | Last Resumed At |

(Leave the data rows empty — they'll be filled as students use the app)

**Tab 3: "Tasks"** — Add these column headers in Row 1:

| A | B | C | D |
|---|---|---|---|
| Task ID | Task Name | Order | Min Duration |

Then add dummy tasks:

| A | B | C | D |
|---|---|---|---|
| T001 | Learn HTML basics | 1 | 10 |
| T002 | Learn CSS fundamentals | 2 | 10 |
| T003 | Build a simple webpage | 3 | 15 |
| T004 | Learn JavaScript variables | 4 | 10 |
| T005 | Learn JavaScript functions | 5 | 15 |

---

## Step 2: Add the Apps Script

1. In your Google Sheet, go to **Extensions → Apps Script**
2. This opens a new tab with a code editor
3. **Delete** any existing code in the editor
4. Open the file `apps-script/Code.gs` from this project
5. **Copy the entire contents** and paste it into the Apps Script editor
6. **Change the admin password** on line 7: replace `"admin123"` with your desired password
7. Click the **Save** button (floppy disk icon) or press Ctrl+S

---

## Step 3: Deploy the Apps Script

1. In the Apps Script editor, click **Deploy → New deployment**
2. Click the gear icon next to "Select type" and choose **Web app**
3. Set these options:
   - **Description**: "Student Tracker API"
   - **Execute as**: "Me"
   - **Who has access**: "Anyone"
4. Click **Deploy**
5. You'll be asked to authorize — click **Review Permissions**, select your Google account, and allow access
   - If you see "Google hasn't verified this app", click **Advanced → Go to (project name)**
6. **Copy the Web App URL** — it looks like: `https://script.google.com/macros/s/ABCDEF.../exec`

---

## Step 4: Configure the Frontend

1. Open the file `js/config.js` in a text editor
2. Replace `"YOUR_APPS_SCRIPT_URL_HERE"` with the URL you copied in Step 3
3. Save the file

---

## Step 5: Test Locally

1. Open `index.html` in your browser (just double-click it)
2. Log in with one of the dummy students:
   - Email: `alice@test.com`, Password: `pass123`
3. You should see the task dashboard with 5 tasks
4. Try starting a task, pausing it, resuming it
5. Test the admin dashboard: open `admin.html`, use the password you set in Step 2

---

## Step 6: Deploy Online (Optional)

### Option A: GitHub Pages

1. Create a GitHub repository
2. Push all files (except the `apps-script` folder and `docs` folder — those are just for reference)
3. Go to repository **Settings → Pages**
4. Set source to "Deploy from a branch", select `main`, click Save
5. Your site will be available at `https://yourusername.github.io/reponame/`

### Option B: Netlify

1. Go to [netlify.com](https://netlify.com) and sign up
2. Drag and drop your project folder onto the Netlify dashboard
3. Your site will be live instantly with a random URL
4. You can configure a custom domain in the site settings

---

## Updating the Apps Script

If you make changes to `Code.gs`:
1. Open the Apps Script editor (Extensions → Apps Script in your Sheet)
2. Replace the code and save
3. Go to **Deploy → Manage deployments**
4. Click the pencil icon on your deployment
5. Change **Version** to "New version"
6. Click **Deploy**

The URL stays the same — no need to update `config.js`.

---

## Adding More Students

Just add new rows to the "Students" tab in your Google Sheet. No code changes needed.

## Adding/Changing Tasks

Edit the "Tasks" tab in your Google Sheet. Change task names, reorder (update the Order column), or adjust minimum durations. Changes take effect immediately.

**Note:** If a student has already started a task and you change its Task ID, their progress for that task will be lost. It's safe to change Task Name, Order, and Min Duration.
