// [ACTION_REQUIRED]: Update with your project details and URLs
const PROJECTS = [
  {
    title: 'ClearWater Dosing',
    description: 'Automated pool chemistry monitor, tracker, and dosing report generator. Collects readings via WaterGuru cloud polling and OCR screenshot processing, calculates LSI and chemical doses with cold-water and suspicious-reading guardrails, and delivers email notifications, Safari-ready web reports, Google Sheets logging, and yearly trend charts.',
    tags: ['Web App', 'Automation', 'OCR', 'Google Sheets', 'Email Alerts'],
    url: 'https://script.google.com/macros/s/AKfycbx3csKZQwhAd0Wjs90Q0737oQS4B5aDSdXO2D1KIABdGb1HJC-wO-i2v9gJ4AqnxB5U/exec'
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
    url: 'https://www.google.com/search?rlz=1C5MACD_enUS1069US1069&sourceid=chrome&ie=UTF-8&amc=1&gs_lcrp=EgZjaHJvbWUqFQgFEAAYQhi0AhjqAhjwBRieBhj2BjISCAAQIxgnGOoCGPAFGJ4GGKIHMhIIARAjGCcY6gIY8AUYngYYogcyEggCECMYJxjqAhjwBRieBhiiBzISCAMQIxgnGOoCGPAFGJ4GGKIHMhIIBBAjGCcY6gIY8AUYngYYogcyFQgFEAAYQhi0AhjqAhjwBRieBhj2BtIBDjc2MDUzMjE5MmowajMxqAIGsAIB&cud=1&sxsrf=AKL5yDh2XSaRMfKAYIRoToIXY_LbqZE43w%3A1798263255562&ved=0CDEQ2_wOahcKEwjo09jUrPCYAxUAAAAAHQAAAAAQPg&udm=50&zs=1'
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
  }
];

const IDEAS_PROPERTY_KEY = 'PROJECT_IDEAS';

/**
 * Serves the landing page, projects, tools, and ideas web app.
 *
 * @param {GoogleAppsScript.Events.DoGet} e The HTTP GET event object.
 * @returns {GoogleAppsScript.HTML.HtmlOutput} The rendered HTML page.
 */
function doGet(e) {
  const rawPage = (e && e.parameter && e.parameter.page) ? String(e.parameter.page) : 'home';
  const page = (rawPage === 'projects' || rawPage === 'rv-solar' || rawPage === 'tools' || rawPage === 'ideas') ? rawPage : 'home';
  const template = HtmlService.createTemplateFromFile('Index');
  template.initialPage = page;
  template.projectsJson = JSON.stringify(PROJECTS).replace(/</g, '\\u003c');
  template.toolsJson = JSON.stringify(TOOLS).replace(/</g, '\\u003c');
  template.ideasJson = JSON.stringify(getIdeas()).replace(/</g, '\\u003c');

  return template.evaluate()
    .setTitle('Dave Butterfield | Projects')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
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
 * @returns {Array<Object>} Updated array of saved idea objects.
 * @throws {Error} If the idea title is missing.
 */
function addIdea(payload) {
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
 * @returns {Array<Object>} Updated array of saved idea objects.
 */
function deleteIdea(ideaId) {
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
