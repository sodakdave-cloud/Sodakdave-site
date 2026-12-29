// [ACTION_REQUIRED]: Update with your project details and URLs
const PROJECTS = [
  {
    title: 'ClearWater Dosing',
    description: 'Automated pool chemistry monitor, tracker, and dosing report generator. Collects readings via WaterGuru cloud polling and OCR screenshot processing, calculates LSI and chemical doses with cold-water and suspicious-reading guardrails, and delivers email notifications, Safari-ready web reports, Google Sheets logging, and yearly trend charts.',
    tags: ['Web App', 'Automation', 'OCR', 'Google Sheets', 'Email Alerts'],
    url:'https://sodakdave-cloud.github.io/ClearWater-Dosing-App/'
'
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
  if (action === 'list') {
    return jsonOut_({ ok: true, ideas: getIdeas() });
  }
  if (action === 'add') {
    try {
      const updated = addIdea({
        project: e.parameter.project || 'Future Project',
        title: e.parameter.title || '',
        notes: e.parameter.notes || ''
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
function addIdea(payload, passcode) {
  verifyIdeaPasscode_(passcode);

  const title = payload && payload.title ? String(payload.title).trim() : '';
  if (!title) {
    throw new Error('Please enter an idea title.');
  }

  const project = payload && payload.project ? String(payload.project).trim() : 'Future Project';
  const notes = payload && payload.notes ? String(payload.notes).trim() : '';

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ideas = getIdeas();
    ideas.unshift({
      id: Utilities.getUuid(),
      project: project || 'Future Project',
      title: title,
      notes: notes,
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
