// [ACTION_REQUIRED]: Update with your project details and URLs
const PROJECTS = [
  {
    title: 'ClearWater Dosing',
    description: 'Automated pool chemistry monitor, tracker, and dosing report generator. Collects readings via WaterGuru cloud polling and OCR screenshot processing, calculates LSI and chemical doses with cold-water and suspicious-reading guardrails, and delivers email notifications, Safari-ready web reports, Google Sheets logging, and yearly trend charts.',
    tags: ['Web App', 'Automation', 'OCR', 'Google Sheets', 'Email Alerts'],
    url: 'https://sodakdave-cloud.github.io/ClearWater-Dosing-App/'
  },
  {
    title: 'Heirloom',
    description: 'Heirloom is a voice-first collaborative memoir studio that helps families preserve life stories, photographs, and family trees for future generations. Through guided interviews, a permanent verbatim archive, and shared family contributions, it turns spoken memories into a documentary story alongside private succession tools for drafting an editable eulogy, obituary, and Celebration of Life tribute.',
    tags: ['Web App', 'Voice-First', 'Memoir', 'Family Archive'],
    url: 'https://heirloom-1227.ai.studio/#interview'
  },
  {
    title: 'Thor XG32 RV Solar',
    description: 'Complete RV Electrical & Solar Master Installation Manual (Rev 12) for a 2021 Thor Magnitude / Omni XG32. Covers Stages 0–5 including 1,200W to 1,920W roof solar, Renogy Rover 100A MPPT, 600Ah LiFePO4 bank, Xantrex Freedom X 2000 inverter, 4-circuit AC sub-panel with Micro-Air EasyStart, Intellitec AESS load shedding, and 22-ft trailer DC-DC umbilical integration.',
    tags: ['RV Solar', 'LiFePO4', 'Installation Manual', 'Stages 0-5'],
    view: 'rv-solar'
  }
];

const TOOLS = [
  {
    title: 'Google AI',
    description: 'AI-powered search and conversational assistant used for research, brainstorming, and project planning.',
    tags: ['AI', 'Research', 'Planning'],
    url: 'https://google.com'
  },
  {
    title: 'Google Apps Script',
    description: 'Cloud-based JavaScript platform for building Google Workspace automations, web apps, and integrations.',
    tags: ['Development', 'Automation', 'Web Apps'],
    url: 'https://script.google.com/home/'
  },
  {
    title: 'Google AI Studio',
    description: 'Prototyping environment for building and managing Gemini-powered apps and workflows.',
    tags: ['AI', 'Prototyping', 'Apps'],
    url: 'https://aistudio.google.com/apps?source=user&tag=created-by-you'
  },
  {
    title: 'Google Drive',
    description: 'Central cloud storage for project documentation, schematics, manuals, and shared assets.',
    tags: ['Storage', 'Docs', 'Assets'],
    url: 'https://drive.google.com/drive/my-drive?lfhs=2'
  },
  {
    title: 'GitHub',
    description: 'Code hosting, version control, and collaboration platform for software projects and repositories.',
    tags: ['Code', 'Version Control', 'Repositories'],
    url: 'https://github.com/'
  }
];

const IDEAS_PROPERTY_KEY = 'PROJECT_IDEAS';
const TASKS_PROPERTY_KEY = 'PROJECT_TASKS';
const IDEA_PASSCODE_KEY = 'IDEA_PASSCODE';

/**
 * Verifies the owner passcode stored in Script Properties.
 *
 * @param {string} passcode The passcode supplied by the client.
 * @throws {Error} If IDEA_PASSCODE is not configured or does not match.
 */
function verifyIdeaPasscode_(passcode) {
  const expected = PropertiesService.getScriptProperties().getProperty(IDEA_PASSCODE_KEY);
  if (!expected) {
    throw new Error('IDEA_PASSCODE is not configured in Script Properties.');
  }
  if (!passcode || String(passcode).trim() !== expected) {
    throw new Error('Unauthorized: Invalid owner passcode.');
  }
}

/**
 * Serializes an object as a JSON ContentService response.
 *
 * @param {Object} obj The payload to serialize.
 * @returns {GoogleAppsScript.Content.TextOutput} The JSON response.
 */
function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Serves the JSON ideas API (?action=list|add|delete) or falls back to the
 * landing page, projects, tools, and ideas HTML web app.
 *
 * @param {GoogleAppsScript.Events.DoGet} e The HTTP GET event object.
 * @returns {GoogleAppsScript.HTML.HtmlOutput|GoogleAppsScript.Content.TextOutput} The rendered HTML page or JSON response.
 */
function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action) : '';
  if (action === 'verify_passcode') {
    try {
      verifyIdeaPasscode_(e.parameter.passcode || '');
      return jsonOut_({ ok: true });
    } catch (err) {
      return jsonOut_({ ok: false, error: err && err.message ? err.message : String(err) });
    }
  }
  if (action === 'list') {
    return jsonOut_({ ok: true, ideas: getIdeas() });
  }
  if (action === 'add') {
    try {
      const updated = addIdea({
        project: e.parameter.project || 'Future Project',
        priority: e.parameter.priority || 'Medium',
        title: e.parameter.title || '',
        notes: e.parameter.notes || '',
        completed: e.parameter.completed || 'false'
      }, e.parameter.passcode || '');
      return jsonOut_({ ok: true, ideas: updated });
    } catch (err) {
      return jsonOut_({ ok: false, error: err && err.message ? err.message : String(err) });
    }
  }
  if (action === 'update') {
    try {
      const updated = updateIdea({
        id: e.parameter.id || '',
        project: e.parameter.project,
        priority: e.parameter.priority,
        title: e.parameter.title,
        notes: e.parameter.notes,
        completed: e.parameter.completed
      }, e.parameter.passcode || '');
      return jsonOut_({ ok: true, ideas: updated });
    } catch (err) {
      return jsonOut_({ ok: false, error: err && err.message ? err.message : String(err) });
    }
  }
  if (action === 'delete') {
    try {
      const updated = deleteIdea(e.parameter.id || '', e.parameter.passcode || '');
      return jsonOut_({ ok: true, ideas: updated });
    } catch (err) {
      return jsonOut_({ ok: false, error: err && err.message ? err.message : String(err) });
    }
  }
  if (action === 'tasks_list') {
    return jsonOut_({ ok: true, tasks: getTasks() });
  }
  if (action === 'tasks_add') {
    try {
      const updated = addTask(e.parameter || {}, e.parameter.passcode || '');
      return jsonOut_({ ok: true, tasks: updated });
    } catch (err) {
      return jsonOut_({ ok: false, error: err && err.message ? err.message : String(err) });
    }
  }
  if (action === 'tasks_update') {
    try {
      const updated = updateTask(e.parameter || {}, e.parameter.passcode || '');
      return jsonOut_({ ok: true, tasks: updated });
    } catch (err) {
      return jsonOut_({ ok: false, error: err && err.message ? err.message : String(err) });
    }
  }
  if (action === 'tasks_delete') {
    try {
      const updated = deleteTask(e.parameter.id || '', e.parameter.passcode || '');
      return jsonOut_({ ok: true, tasks: updated });
    } catch (err) {
      return jsonOut_({ ok: false, error: err && err.message ? err.message : String(err) });
    }
  }
  if (action === 'tasks_reorder') {
    try {
      const updated = reorderTasks(e.parameter.ids || '', e.parameter.passcode || '');
      return jsonOut_({ ok: true, tasks: updated });
    } catch (err) {
      return jsonOut_({ ok: false, error: err && err.message ? err.message : String(err) });
    }
  }

  try {
    const rawPage = (e && e.parameter && e.parameter.page) ? String(e.parameter.page) : 'home';
    const page = (rawPage === 'projects' || rawPage === 'rv-solar' || rawPage === 'tools' || rawPage === 'ideas') ? rawPage : 'home';
    const template = HtmlService.createTemplateFromFile('Landing');
    template.initialPage = page;
    template.projectsJson = JSON.stringify(PROJECTS).replace(/</g, '\\u003c');
    template.toolsJson = JSON.stringify(TOOLS).replace(/</g, '\\u003c');
    template.ideasJson = JSON.stringify(getIdeas()).replace(/</g, '\\u003c');

    return template.evaluate()
      .setTitle('Dave Butterfield | Projects')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  } catch (err) {
    return HtmlService.createHtmlOutput(
      '<pre style="padding:20px;color:#b91c1c;font-family:monospace;">doGet Error:\n' +
      String(err && err.stack ? err.stack : err) +
      '</pre>'
    ).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
}

/**
 * Retrieves all saved project ideas from Script Properties.
 *
 * @returns {Array<Object>} Array of saved idea objects.
 */
function getIdeas() {
  const raw = PropertiesService.getScriptProperties().getProperty(IDEAS_PROPERTY_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Failed to parse saved ideas: ' + err.message);
    return [];
  }
}

/**
 * Saves a new project idea to Script Properties.
 *
 * @param {Object} payload Idea details containing project, title, and notes.
 * @param {string} passcode The owner passcode for write access.
 * @returns {Array<Object>} Updated array of saved idea objects.
 * @throws {Error} If unauthorized or if the idea title is missing.
 */
function parseIdeaCompleted_(raw) {
  if (raw === true) return true;
  const val = String(raw || '').trim().toLowerCase();
  return val === 'true' || val === '1' || val === 'yes';
}

function normalizeIdeaPriority_(raw) {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'high') return 'High';
  if (val === 'low') return 'Low';
  return 'Medium';
}

function addIdea(payload, passcode) {
  verifyIdeaPasscode_(passcode);

  const title = payload && payload.title ? String(payload.title).trim() : '';
  if (!title) {
    throw new Error('Please enter an idea title.');
  }

  const project = payload && payload.project ? String(payload.project).trim() : 'Future Project';
  const priority = normalizeIdeaPriority_(payload && payload.priority);
  const notes = payload && payload.notes ? String(payload.notes).trim() : '';
  const completed = parseIdeaCompleted_(payload && payload.completed);

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ideas = getIdeas();
    ideas.unshift({
      id: Utilities.getUuid(),
      project: project || 'Future Project',
      priority: priority,
      title: title,
      notes: notes,
      completed: completed,
      completedAt: completed ? new Date().toISOString() : '',
      createdAt: new Date().toISOString()
    });
    PropertiesService.getScriptProperties().setProperty(IDEAS_PROPERTY_KEY, JSON.stringify(ideas));
    console.log('Added idea "' + title + '" for "' + (project || 'Future Project') + '".');
    return ideas;
  } finally {
    lock.releaseLock();
  }
}

/**
 * Updates an existing saved project idea by ID, including completion state.
 *
 * @param {Object} payload Updated idea fields including id.
 * @param {string} passcode The owner passcode for write access.
 * @returns {Array<Object>} Updated array of saved idea objects.
 */
function updateIdea(payload, passcode) {
  verifyIdeaPasscode_(passcode);

  const targetId = payload && payload.id ? String(payload.id).trim() : '';
  if (!targetId) throw new Error('Idea ID is required.');

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ideas = getIdeas().map(function (item) {
      if (item.id !== targetId) return item;
      const nextCompleted = payload.completed !== undefined ? parseIdeaCompleted_(payload.completed) : Boolean(item.completed);
      const nextTitle = payload.title !== undefined ? String(payload.title).trim() : item.title;
      if (!nextTitle) throw new Error('Please enter an idea title.');
      return {
        id: item.id,
        project: payload.project !== undefined ? (String(payload.project).trim() || 'Future Project') : (item.project || 'Future Project'),
        priority: payload.priority !== undefined ? normalizeIdeaPriority_(payload.priority) : normalizeIdeaPriority_(item.priority),
        title: nextTitle,
        notes: payload.notes !== undefined ? String(payload.notes).trim() : (item.notes || ''),
        completed: nextCompleted,
        completedAt: nextCompleted ? (item.completedAt || new Date().toISOString()) : '',
        createdAt: item.createdAt || new Date().toISOString()
      };
    });
    PropertiesService.getScriptProperties().setProperty(IDEAS_PROPERTY_KEY, JSON.stringify(ideas));
    return ideas;
  } finally {
    lock.releaseLock();
  }
}

/**
 * Deletes a saved project idea by its ID.
 *
 * @param {string} ideaId The unique ID of the idea to remove.
 * @param {string} passcode The owner passcode for write access.
 * @returns {Array<Object>} Updated array of saved idea objects.
 * @throws {Error} If unauthorized.
 */
function deleteIdea(ideaId, passcode) {
  verifyIdeaPasscode_(passcode);

  const targetId = ideaId ? String(ideaId) : '';
  if (!targetId) return getIdeas();

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ideas = getIdeas().filter(function (item) {
      return item.id !== targetId;
    });
    PropertiesService.getScriptProperties().setProperty(IDEAS_PROPERTY_KEY, JSON.stringify(ideas));
    console.log('Deleted idea ' + targetId + '.');
    return ideas;
  } finally {
    lock.releaseLock();
  }
}

/**
 * Clamps a numeric task priority to the 1–10 range (1 = highest, 10 = lowest).
 *
 * @param {*} raw Raw priority input.
 * @returns {number} Normalized integer between 1 and 10.
 */
function normalizeTaskPriority_(raw) {
  const num = parseInt(raw, 10);
  if (isNaN(num)) return 5;
  if (num < 1) return 1;
  if (num > 10) return 10;
  return num;
}

/**
 * Normalizes a task status value.
 *
 * @param {*} raw Raw status input.
 * @returns {string} 'To Do', 'In Progress', or 'Done'.
 */
function normalizeTaskStatus_(raw) {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'in progress') return 'In Progress';
  if (val === 'done') return 'Done';
  return 'To Do';
}

/**
 * Parses comma-separated or array tags into a trimmed string array.
 *
 * @param {*} raw Raw tags input.
 * @returns {Array<string>} Cleaned tag list.
 */
function parseTaskTags_(raw) {
  if (Array.isArray(raw)) {
    return raw.map(function (t) { return String(t || '').trim(); }).filter(Boolean);
  }
  return String(raw || '').split(',').map(function (t) { return t.trim(); }).filter(Boolean);
}

/**
 * Retrieves all saved tasks from Script Properties.
 *
 * @returns {Array<Object>} Array of saved task objects.
 */
function getTasks() {
  const raw = PropertiesService.getScriptProperties().getProperty(TASKS_PROPERTY_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Failed to parse saved tasks: ' + err.message);
    return [];
  }
}

/**
 * Adds a new task (optionally linked to a parent Idea) to Script Properties.
 *
 * @param {Object} payload Task details.
 * @param {string} passcode Owner passcode for write access.
 * @returns {Array<Object>} Updated array of saved tasks.
 */
function addTask(payload, passcode) {
  verifyIdeaPasscode_(passcode);

  const title = payload && payload.title ? String(payload.title).trim() : '';
  if (!title) {
    throw new Error('Please enter a task name.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const tasks = getTasks();
    tasks.unshift({
      id: Utilities.getUuid(),
      title: title,
      description: payload && payload.description ? String(payload.description).trim() : '',
      priority: normalizeTaskPriority_(payload && payload.priority),
      status: normalizeTaskStatus_(payload && payload.status),
      ideaId: payload && payload.ideaId ? String(payload.ideaId).trim() : '',
      ideaTitle: payload && payload.ideaTitle ? String(payload.ideaTitle).trim() : '',
      url: payload && payload.url ? String(payload.url).trim() : '',
      tags: parseTaskTags_(payload && payload.tags),
      createdAt: new Date().toISOString()
    });
    PropertiesService.getScriptProperties().setProperty(TASKS_PROPERTY_KEY, JSON.stringify(tasks));
    return tasks;
  } finally {
    lock.releaseLock();
  }
}

/**
 * Updates an existing task by ID.
 *
 * @param {Object} payload Updated task fields including id.
 * @param {string} passcode Owner passcode for write access.
 * @returns {Array<Object>} Updated array of saved tasks.
 */
function updateTask(payload, passcode) {
  verifyIdeaPasscode_(passcode);

  const targetId = payload && payload.id ? String(payload.id).trim() : '';
  const title = payload && payload.title ? String(payload.title).trim() : '';
  if (!targetId) throw new Error('Task ID is required.');
  if (!title) throw new Error('Please enter a task name.');

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const tasks = getTasks().map(function (item) {
      if (item.id !== targetId) return item;
      return {
        id: item.id,
        title: title,
        description: payload.description !== undefined ? String(payload.description).trim() : (item.description || ''),
        priority: normalizeTaskPriority_(payload.priority),
        status: normalizeTaskStatus_(payload.status),
        ideaId: payload.ideaId !== undefined ? String(payload.ideaId).trim() : (item.ideaId || ''),
        ideaTitle: payload.ideaTitle !== undefined ? String(payload.ideaTitle).trim() : (item.ideaTitle || ''),
        url: payload.url !== undefined ? String(payload.url).trim() : (item.url || ''),
        tags: parseTaskTags_(payload.tags),
        createdAt: item.createdAt || new Date().toISOString()
      };
    });
    PropertiesService.getScriptProperties().setProperty(TASKS_PROPERTY_KEY, JSON.stringify(tasks));
    return tasks;
  } finally {
    lock.releaseLock();
  }
}

/**
 * Deletes a saved task by ID.
 *
 * @param {string} taskId The unique ID of the task to remove.
 * @param {string} passcode Owner passcode for write access.
 * @returns {Array<Object>} Updated array of saved tasks.
 */
function deleteTask(taskId, passcode) {
  verifyIdeaPasscode_(passcode);

  const targetId = taskId ? String(taskId) : '';
  if (!targetId) return getTasks();

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const tasks = getTasks().filter(function (item) {
      return item.id !== targetId;
    });
    PropertiesService.getScriptProperties().setProperty(TASKS_PROPERTY_KEY, JSON.stringify(tasks));
    return tasks;
  } finally {
    lock.releaseLock();
  }
}

/**
 * Reorders saved tasks according to a comma-separated list of IDs.
 *
 * @param {string} idsCsv Comma-separated task IDs in desired order.
 * @param {string} passcode Owner passcode for write access.
 * @returns {Array<Object>} Reordered array of saved tasks.
 */
function reorderTasks(idsCsv, passcode) {
  verifyIdeaPasscode_(passcode);

  const order = String(idsCsv || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const tasks = getTasks();
    const byId = {};
    tasks.forEach(function (t) { byId[t.id] = t; });
    const reordered = [];
    const seen = {};
    order.forEach(function (id) {
      if (byId[id] && !seen[id]) {
        reordered.push(byId[id]);
        seen[id] = true;
      }
    });
    tasks.forEach(function (t) {
      if (!seen[t.id]) reordered.push(t);
    });
    PropertiesService.getScriptProperties().setProperty(TASKS_PROPERTY_KEY, JSON.stringify(reordered));
    return reordered;
  } finally {
    lock.releaseLock();
  }
}
