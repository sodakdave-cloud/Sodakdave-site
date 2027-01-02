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

// Isolated authentication storage keys for sodakdave (separate from any other project)
const AUTH_USERS_PROPERTY_KEY = 'SODAKDAVE_AUTH_USERS_V1';
const AUTH_SESSIONS_PROPERTY_KEY = 'SODAKDAVE_AUTH_SESSIONS_V1';
const FIRST_SIGNIN_CODE_PROPERTY_KEY = 'FIRST_SIGNIN_CODE';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const PASSWORD_HASH_ITERATIONS = 5000;

// Named accounts with zero pre-configured passwords (first-sign-in setup).
// Add additional named accounts here (role: 'admin' or 'member') as needed.
const AUTH_DEFAULT_USERS = [
  { name: 'Dave', role: 'admin' }
];

/**
 * Computes lowercase hex SHA-256 digest of a UTF-8 string.
 *
 * @param {string} input Input string.
 * @returns {string} 64-character hex digest.
 */
function sha256Hex_(input) {
  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(input || ''),
    Utilities.Charset.UTF_8
  );
  return bytes.map(function (b) {
    const v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

/**
 * Constant-time string comparison to avoid timing leaks.
 *
 * @param {string} a First string.
 * @param {string} b Second string.
 * @returns {boolean} True when identical.
 */
function constantTimeEquals_(a, b) {
  const strA = String(a || '');
  const strB = String(b || '');
  const lenA = strA.length;
  const lenB = strB.length;
  const maxLen = Math.max(lenA, lenB);
  let diff = lenA ^ lenB;
  for (let i = 0; i < maxLen; i++) {
    const codeA = i < lenA ? strA.charCodeAt(i) : 0;
    const codeB = i < lenB ? strB.charCodeAt(i) : 0;
    diff |= (codeA ^ codeB);
  }
  return diff === 0;
}

/**
 * Generates a high-entropy random hex string of the requested length (32 or 64).
 *
 * @param {number} length Hex length (default 64).
 * @returns {string} Random lowercase hex string.
 */
function generateRandomHex_(length) {
  const targetLen = length || 64;
  let out = '';
  while (out.length < targetLen) {
    out += sha256Hex_(
      Utilities.getUuid() + ':' +
      Utilities.getUuid() + ':' +
      Date.now() + ':' +
      Math.random()
    );
  }
  return out.slice(0, targetLen);
}

/**
 * Derives an iterated salted SHA-256 password hash scoped to sodakdave.
 *
 * @param {string} password Plaintext password (never logged or stored).
 * @param {string} salt Per-user random salt.
 * @returns {string} Hex digest.
 */
function hashPassword_(password, salt) {
  let digest = sha256Hex_('sodakdave:v1:' + salt + ':' + password);
  for (let i = 0; i < PASSWORD_HASH_ITERATIONS; i++) {
    digest = sha256Hex_(digest + ':' + salt);
  }
  return digest;
}

/**
 * Loads named user records from Script Properties and ensures all default
 * accounts exist with empty credentials if not yet claimed.
 *
 * @returns {Object} Map keyed by lowercase username.
 */
function loadAuthUsersMap_() {
  const props = PropertiesService.getScriptProperties();
  let map = {};
  const raw = props.getProperty(AUTH_USERS_PROPERTY_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') map = parsed;
    } catch (err) {
      map = {};
    }
  }
  AUTH_DEFAULT_USERS.forEach(function (def) {
    const key = def.name.toLowerCase();
    if (!map[key]) {
      map[key] = {
        name: def.name,
        role: def.role === 'admin' ? 'admin' : 'member',
        salt: '',
        passwordHash: '',
        passwordSetAt: ''
      };
    } else {
      map[key].name = map[key].name || def.name;
      map[key].role = def.role === 'admin' ? 'admin' : (map[key].role || 'member');
    }
  });
  return map;
}

function saveAuthUsersMap_(map) {
  PropertiesService.getScriptProperties().setProperty(AUTH_USERS_PROPERTY_KEY, JSON.stringify(map));
}

function loadAuthSessionsMap_() {
  const raw = PropertiesService.getScriptProperties().getProperty(AUTH_SESSIONS_PROPERTY_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return (parsed && typeof parsed === 'object') ? parsed : {};
  } catch (err) {
    return {};
  }
}

function pruneAndSaveSessionsMap_(sessions) {
  const now = Date.now();
  const pruned = {};
  Object.keys(sessions || {}).forEach(function (hashKey) {
    const entry = sessions[hashKey];
    if (entry && entry.expiresAtMs && entry.expiresAtMs > now) {
      pruned[hashKey] = entry;
    }
  });
  PropertiesService.getScriptProperties().setProperty(AUTH_SESSIONS_PROPERTY_KEY, JSON.stringify(pruned));
  return pruned;
}

function isSetupCodeRequired_() {
  const code = PropertiesService.getScriptProperties().getProperty(FIRST_SIGNIN_CODE_PROPERTY_KEY);
  return Boolean(code && String(code).trim());
}

/**
 * Returns only safe public user metadata (never salts, hashes, or passwords).
 *
 * @returns {Object} Safe auth users payload.
 */
function getAuthUsersPayload_() {
  const map = loadAuthUsersMap_();
  const users = Object.keys(map).map(function (key) {
    const u = map[key];
    return {
      name: u.name,
      role: u.role === 'admin' ? 'admin' : 'member',
      hasPassword: Boolean(u.salt && u.passwordHash)
    };
  });
  return {
    ok: true,
    users: users,
    setupCodeRequired: isSetupCodeRequired_()
  };
}

/**
 * Issues a 64-character opaque 30-day session token and stores only its SHA-256 hash.
 * Caller must hold ScriptLock before invoking.
 *
 * @param {string} editor User display name.
 * @param {string} role User role ('admin' | 'member').
 * @returns {Object} Issued session payload for client.
 */
function issueSessionLocked_(editor, role) {
  const token = generateRandomHex_(64);
  const tokenHash = sha256Hex_(token);
  const now = Date.now();
  const expiresAtMs = now + SESSION_TTL_MS;
  const sessions = loadAuthSessionsMap_();
  sessions[tokenHash] = {
    editor: editor,
    role: role === 'admin' ? 'admin' : 'member',
    createdAtMs: now,
    expiresAtMs: expiresAtMs
  };
  pruneAndSaveSessionsMap_(sessions);
  return {
    ok: true,
    editor: editor,
    role: role === 'admin' ? 'admin' : 'member',
    token: token,
    expiresAt: new Date(expiresAtMs).toISOString()
  };
}

/**
 * Handles first-sign-in password setup for an unclaimed named account.
 *
 * @param {Object} params Query parameters (user, password, remember, setupCode).
 * @returns {Object} Issued session payload.
 */
function handleSetInitialPassword_(params) {
  const userName = String((params && params.user) || '').trim();
  const password = String((params && (params.password || params.passcode)) || '');
  const setupCode = String((params && params.setupCode) || '').trim();

  if (!userName) {
    throw createHttpError_(400, 'Please select a user account.');
  }
  if (password.length < 6) {
    throw createHttpError_(400, 'Password must be at least 6 characters.');
  }

  const expectedCode = PropertiesService.getScriptProperties().getProperty(FIRST_SIGNIN_CODE_PROPERTY_KEY);
  if (expectedCode && String(expectedCode).trim()) {
    if (!setupCode || !constantTimeEquals_(setupCode, String(expectedCode).trim())) {
      throw createHttpError_(401, 'Unauthorized: Invalid one-time setup code.');
    }
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const users = loadAuthUsersMap_();
    const key = userName.toLowerCase();
    const record = users[key];
    if (!record) {
      throw createHttpError_(404, 'User account not found.');
    }
    if (record.salt && record.passwordHash) {
      throw createHttpError_(409, 'This account already has a password set. Please sign in normally.');
    }

    const salt = generateRandomHex_(32);
    record.salt = salt;
    record.passwordHash = hashPassword_(password, salt);
    record.passwordSetAt = new Date().toISOString();
    users[key] = record;
    saveAuthUsersMap_(users);

    return issueSessionLocked_(record.name, record.role);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Authenticates via active session token OR named user + password.
 *
 * @param {Object} params Query parameters (token OR user + passcode/password).
 * @returns {Object} Session payload.
 */
function handleAuthCheck_(params) {
  const token = String((params && params.token) || '').trim();
  if (token) {
    const caller = resolveTokenSession_(token);
    if (!caller) {
      throw createHttpError_(401, 'Unauthorized: Session expired or invalid.');
    }
    return {
      ok: true,
      editor: caller.editor,
      role: caller.role,
      expiresAt: caller.expiresAt
    };
  }

  const userName = String((params && params.user) || '').trim();
  const password = String((params && (params.passcode || params.password)) || '');
  if (!userName || !password) {
    throw createHttpError_(401, 'Unauthorized: User and password are required.');
  }

  const users = loadAuthUsersMap_();
  const record = users[userName.toLowerCase()];
  if (!record || !record.salt || !record.passwordHash) {
    throw createHttpError_(401, 'Unauthorized: Account is not set up yet or credentials are invalid.');
  }

  const computedHash = hashPassword_(password, record.salt);
  if (!constantTimeEquals_(computedHash, record.passwordHash)) {
    throw createHttpError_(401, 'Unauthorized: Incorrect password.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    return issueSessionLocked_(record.name, record.role);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Immediately revokes an active session token on the server.
 *
 * @param {string} token Raw session token.
 * @returns {Object} Confirmation envelope.
 */
function handleRevokeSession_(token) {
  const rawToken = String(token || '').trim();
  if (!rawToken) return { ok: true };
  const tokenHash = sha256Hex_(rawToken);

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sessions = loadAuthSessionsMap_();
    if (Object.prototype.hasOwnProperty.call(sessions, tokenHash)) {
      delete sessions[tokenHash];
    }
    pruneAndSaveSessionsMap_(sessions);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Server-side admin maintenance helper: clears a user's saved salt & password hash
 * and revokes all active session tokens for that user so they can set a fresh
 * password on their next sign-in. Run directly from the Apps Script editor.
 *
 * @param {string} userName Named user account (e.g., 'Dave').
 * @returns {Object} Summary of reset action.
 */
function resetUserPassword(userName) {
  const target = String(userName || 'Dave').trim();
  if (!target) throw new Error('userName is required.');
  const key = target.toLowerCase();

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const users = loadAuthUsersMap_();
    if (!users[key]) {
      throw new Error('User "' + target + '" not found.');
    }
    users[key].salt = '';
    users[key].passwordHash = '';
    users[key].passwordSetAt = '';
    saveAuthUsersMap_(users);

    const sessions = loadAuthSessionsMap_();
    let revokedCount = 0;
    Object.keys(sessions).forEach(function (hashKey) {
      const entry = sessions[hashKey];
      if (entry && String(entry.editor || '').toLowerCase() === key) {
        delete sessions[hashKey];
        revokedCount++;
      }
    });
    pruneAndSaveSessionsMap_(sessions);
    return { ok: true, user: users[key].name, revokedSessions: revokedCount };
  } finally {
    lock.releaseLock();
  }
}

function createHttpError_(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

function resolveTokenSession_(token) {
  const rawToken = String(token || '').trim();
  if (!rawToken) return null;
  const tokenHash = sha256Hex_(rawToken);
  const sessions = loadAuthSessionsMap_();
  const entry = sessions[tokenHash];
  if (!entry || !entry.expiresAtMs || entry.expiresAtMs <= Date.now()) {
    return null;
  }
  return {
    editor: entry.editor || 'Dave',
    role: entry.role === 'admin' ? 'admin' : 'member',
    expiresAt: new Date(entry.expiresAtMs).toISOString()
  };
}

/**
 * Resolves the authenticated caller from session token (preferred) or passcode.
 *
 * @param {Object|string} authOrParams Request parameters object or legacy passcode string.
 * @returns {{ editor: string, role: string }} Authenticated caller identity.
 */
function resolveAuthCaller_(authOrParams) {
  const params = (typeof authOrParams === 'string')
    ? { passcode: authOrParams }
    : (authOrParams || {});

  const token = String(params.token || '').trim();
  if (token) {
    const sessionCaller = resolveTokenSession_(token);
    if (!sessionCaller) {
      throw createHttpError_(401, 'Unauthorized: Session expired or invalid.');
    }
    return sessionCaller;
  }

  const userName = String(params.user || '').trim();
  const passcode = String(params.passcode || params.password || '');
  if (userName && passcode) {
    const users = loadAuthUsersMap_();
    const record = users[userName.toLowerCase()];
    if (record && record.salt && record.passwordHash) {
      const computed = hashPassword_(passcode, record.salt);
      if (constantTimeEquals_(computed, record.passwordHash)) {
        return { editor: record.name, role: record.role === 'admin' ? 'admin' : 'member' };
      }
      throw createHttpError_(401, 'Unauthorized: Incorrect password.');
    }
  }

  if (passcode) {
    const expectedLegacy = PropertiesService.getScriptProperties().getProperty(IDEA_PASSCODE_KEY);
    if (expectedLegacy && constantTimeEquals_(passcode.trim(), String(expectedLegacy).trim())) {
      return { editor: 'Dave', role: 'admin' };
    }
    throw createHttpError_(401, 'Unauthorized: Invalid credentials.');
  }

  throw createHttpError_(401, 'Unauthorized: Please sign in to continue.');
}

/**
 * Enforces admin-only access on protected backend endpoints.
 *
 * @param {Object|string} authOrParams Request parameters or legacy passcode.
 * @returns {{ editor: string, role: string }} Authenticated admin caller.
 */
function requireAdminCaller_(authOrParams) {
  const caller = resolveAuthCaller_(authOrParams);
  if (caller.role !== 'admin') {
    throw createHttpError_(403, 'Forbidden: Admin access required.');
  }
  return caller;
}

/**
 * Legacy helper preserved for backwards compatibility with older callers.
 *
 * @param {string} passcode The passcode supplied by the client.
 */
function verifyIdeaPasscode_(passcode) {
  resolveAuthCaller_({ passcode: passcode });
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

function jsonError_(err) {
  const message = err && err.message ? err.message : String(err);
  const code = (err && err.code) ? err.code : (/Forbidden/i.test(message) ? 403 : (/Unauthorized/i.test(message) ? 401 : 400));
  return jsonOut_({ ok: false, code: code, error: message });
}

/**
 * Serves the JSON API (auth, ideas, tasks) or falls back to the HTML web app.
 *
 * @param {GoogleAppsScript.Events.DoGet} e The HTTP GET event object.
 * @returns {GoogleAppsScript.HTML.HtmlOutput|GoogleAppsScript.Content.TextOutput}
 */
function doGet(e) {
  const params = (e && e.parameter) ? e.parameter : {};
  const action = params.action ? String(params.action) : '';

  if (action === 'getAuthUsers') {
    try {
      return jsonOut_(getAuthUsersPayload_());
    } catch (err) {
      return jsonError_(err);
    }
  }
  if (action === 'setInitialPassword') {
    try {
      return jsonOut_(handleSetInitialPassword_(params));
    } catch (err) {
      return jsonError_(err);
    }
  }
  if (action === 'authCheck') {
    try {
      return jsonOut_(handleAuthCheck_(params));
    } catch (err) {
      return jsonError_(err);
    }
  }
  if (action === 'revokeSession') {
    try {
      return jsonOut_(handleRevokeSession_(params.token || ''));
    } catch (err) {
      return jsonError_(err);
    }
  }
  if (action === 'verify_passcode') {
    try {
      const caller = resolveAuthCaller_(params);
      return jsonOut_({ ok: true, editor: caller.editor, role: caller.role });
    } catch (err) {
      return jsonError_(err);
    }
  }
  if (action === 'getAvatar') {
    try {
      const requestedUser = String(params.user || '').trim();
      return jsonOut_({ ok: true, user: requestedUser, avatarUrl: getUserAvatar_(requestedUser) });
    } catch (err) {
      return jsonError_(err);
    }
  }
  if (action === 'getVersion') {
    try {
      return jsonOut_(Object.assign({ ok: true }, getAppVersion_()));
    } catch (err) {
      return jsonError_(err);
    }
  }
  if (action === 'saveVersion') {
    try {
      return jsonOut_(saveAppVersion_(params.version || '', params));
    } catch (err) {
      return jsonError_(err);
    }
  }
  if (action === 'list') {
    return jsonOut_({ ok: true, ideas: getIdeas() });
  }
  if (action === 'add') {
    try {
      const updated = addIdea({
        project: params.project || 'Future Project',
        priority: params.priority || 'Medium',
        title: params.title || '',
        notes: params.notes || '',
        status: params.status,
        completed: params.completed || 'false',
        ai: params.ai !== undefined ? params.ai : 'true'
      }, params);
      return jsonOut_({ ok: true, ideas: updated });
    } catch (err) {
      return jsonError_(err);
    }
  }
  if (action === 'update') {
    try {
      const updated = updateIdea({
        id: params.id || '',
        project: params.project,
        priority: params.priority,
        title: params.title,
        notes: params.notes,
        status: params.status,
        completed: params.completed,
        ai: params.ai
      }, params);
      return jsonOut_({ ok: true, ideas: updated });
    } catch (err) {
      return jsonError_(err);
    }
  }
  if (action === 'delete') {
    try {
      const updated = deleteIdea(params.id || '', params);
      return jsonOut_({ ok: true, ideas: updated });
    } catch (err) {
      return jsonError_(err);
    }
  }
  if (action === 'tasks_list') {
    return jsonOut_({ ok: true, tasks: getTasks() });
  }
  if (action === 'tasks_add') {
    try {
      const updated = addTask(params, params);
      return jsonOut_({ ok: true, tasks: updated });
    } catch (err) {
      return jsonError_(err);
    }
  }
  if (action === 'tasks_update') {
    try {
      const updated = updateTask(params, params);
      return jsonOut_({ ok: true, tasks: updated });
    } catch (err) {
      return jsonError_(err);
    }
  }
  if (action === 'tasks_delete') {
    try {
      const updated = deleteTask(params.id || '', params);
      return jsonOut_({ ok: true, tasks: updated });
    } catch (err) {
      return jsonError_(err);
    }
  }
  if (action === 'tasks_reorder') {
    try {
      const updated = reorderTasks(params.ids || '', params);
      return jsonOut_({ ok: true, tasks: updated });
    } catch (err) {
      return jsonError_(err);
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

const AVATAR_PROPERTY_PREFIX = 'SODAKDAVE_AVATAR_V1_';

function getAvatarPropertyKey_(userName) {
  const slug = String(userName || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  if (!slug) return '';
  return AVATAR_PROPERTY_PREFIX + slug;
}

function getUserAvatar_(userName) {
  const key = getAvatarPropertyKey_(userName);
  if (!key) return '';
  try {
    const val = PropertiesService.getScriptProperties().getProperty(key);
    return val ? String(val) : '';
  } catch (err) {
    return '';
  }
}

function saveUserAvatar_(avatarDataUrl, authOrPasscode) {
  const caller = resolveAuthCaller_(authOrPasscode);
  const key = getAvatarPropertyKey_(caller.editor);
  if (!key) throw createHttpError_(400, 'Invalid user account.');

  const cleaned = String(avatarDataUrl || '').trim();
  const props = PropertiesService.getScriptProperties();
  if (!cleaned) {
    props.deleteProperty(key);
    return { ok: true, editor: caller.editor, avatarUrl: '' };
  }
  if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(cleaned)) {
    throw createHttpError_(400, 'Invalid avatar image format.');
  }
  if (cleaned.length > 8500) {
    throw createHttpError_(400, 'Avatar image is too large.');
  }
  props.setProperty(key, cleaned);
  return { ok: true, editor: caller.editor, avatarUrl: cleaned };
}

const APP_VERSION_PROPERTY_KEY = 'SODAKDAVE_APP_VERSION_V1';

function getAppVersion_() {
  try {
    const raw = PropertiesService.getScriptProperties().getProperty(APP_VERSION_PROPERTY_KEY);
    if (!raw) return { version: '', updatedAt: '', updatedBy: '' };
    const parsed = JSON.parse(raw);
    return {
      version: parsed && parsed.version ? String(parsed.version) : '',
      updatedAt: parsed && parsed.updatedAt ? String(parsed.updatedAt) : '',
      updatedBy: parsed && parsed.updatedBy ? String(parsed.updatedBy) : ''
    };
  } catch (err) {
    return { version: '', updatedAt: '', updatedBy: '' };
  }
}

function saveAppVersion_(rawVersion, authOrPasscode) {
  const caller = requireAdminCaller_(authOrPasscode);
  const cleaned = String(rawVersion || '').trim().replace(/^v/i, '');
  if (!cleaned || cleaned.length > 32 || !/^[0-9]+(\.[0-9]+){1,3}(-[A-Za-z0-9.-]+)?$/.test(cleaned)) {
    throw createHttpError_(400, 'Please enter a valid version number (e.g. 1.2.0 or 2027.01.01.1).');
  }
  const record = {
    version: cleaned,
    updatedAt: new Date().toISOString(),
    updatedBy: caller.editor
  };
  PropertiesService.getScriptProperties().setProperty(APP_VERSION_PROPERTY_KEY, JSON.stringify(record));
  return Object.assign({ ok: true }, record);
}

/**
 * Handles JSON POST actions (such as saving a user's avatar photo or app version).
 *
 * @param {GoogleAppsScript.Events.DoPost} e The HTTP POST event object.
 * @returns {GoogleAppsScript.Content.TextOutput}
 */
function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? String(e.postData.contents) : '';
    const body = raw ? JSON.parse(raw) : {};
    const action = body && body.action ? String(body.action) : '';
    if (action === 'saveAvatar') {
      return jsonOut_(saveUserAvatar_(body.avatarUrl || '', body));
    }
    if (action === 'saveVersion') {
      return jsonOut_(saveAppVersion_(body.version || '', body));
    }
    return jsonError_(createHttpError_(400, 'Unsupported POST action.'));
  } catch (err) {
    return jsonError_(err);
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

function normalizeIdeaStatus_(rawStatus, rawCompleted) {
  const val = String(rawStatus || '').trim().toLowerCase();
  if (val === 'completed' || val === 'done') return 'Completed';
  if (val === 'in progress') return 'In Progress';
  if (val === 'open') return 'Open';
  if (rawCompleted !== undefined && parseIdeaCompleted_(rawCompleted)) return 'Completed';
  return 'Open';
}

function addIdea(payload, authOrPasscode) {
  const caller = resolveAuthCaller_(authOrPasscode);

  const title = payload && payload.title ? String(payload.title).trim() : '';
  if (!title) {
    throw createHttpError_(400, 'Please enter an idea title.');
  }

  const project = payload && payload.project ? String(payload.project).trim() : 'Future Project';
  const priority = normalizeIdeaPriority_(payload && payload.priority);
  const notes = payload && payload.notes ? String(payload.notes).trim() : '';
  const status = normalizeIdeaStatus_(payload && payload.status, payload && payload.completed);
  const completed = status === 'Completed';
  const ai = (payload && payload.ai !== undefined && payload.ai !== '')
    ? parseIdeaCompleted_(payload.ai)
    : !completed;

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
      status: status,
      completed: completed,
      completedAt: completed ? new Date().toISOString() : '',
      ai: ai,
      createdBy: caller.editor,
      updatedBy: caller.editor,
      createdAt: new Date().toISOString()
    });
    PropertiesService.getScriptProperties().setProperty(IDEAS_PROPERTY_KEY, JSON.stringify(ideas));
    console.log('Added idea "' + title + '" by ' + caller.editor + '.');
    return ideas;
  } finally {
    lock.releaseLock();
  }
}

/**
 * Updates an existing saved project idea by ID, including status and completion state.
 *
 * @param {Object} payload Updated idea fields including id.
 * @param {Object|string} authOrPasscode Request auth params or legacy passcode.
 * @returns {Array<Object>} Updated array of saved idea objects.
 */
function updateIdea(payload, authOrPasscode) {
  const caller = resolveAuthCaller_(authOrPasscode);

  const targetId = payload && payload.id ? String(payload.id).trim() : '';
  if (!targetId) throw createHttpError_(400, 'Idea ID is required.');

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ideas = getIdeas().map(function (item) {
      if (item.id !== targetId) return item;
      const existingStatus = normalizeIdeaStatus_(item.status, item.completed);
      let nextStatus = existingStatus;
      if (payload.status !== undefined && String(payload.status).trim() !== '') {
        nextStatus = normalizeIdeaStatus_(payload.status, payload.completed);
      } else if (payload.completed !== undefined) {
        nextStatus = parseIdeaCompleted_(payload.completed) ? 'Completed' : (existingStatus === 'Completed' ? 'Open' : existingStatus);
      }
      const nextCompleted = nextStatus === 'Completed';
      const nextAi = payload.ai !== undefined
        ? parseIdeaCompleted_(payload.ai)
        : (item.ai !== undefined ? Boolean(item.ai) : !nextCompleted);
      const nextTitle = payload.title !== undefined ? String(payload.title).trim() : item.title;
      if (!nextTitle) throw createHttpError_(400, 'Please enter an idea title.');
      return {
        id: item.id,
        project: payload.project !== undefined ? (String(payload.project).trim() || 'Future Project') : (item.project || 'Future Project'),
        priority: payload.priority !== undefined ? normalizeIdeaPriority_(payload.priority) : normalizeIdeaPriority_(item.priority),
        title: nextTitle,
        notes: payload.notes !== undefined ? String(payload.notes).trim() : (item.notes || ''),
        status: nextStatus,
        completed: nextCompleted,
        completedAt: nextCompleted ? (item.completedAt || new Date().toISOString()) : '',
        ai: nextAi,
        createdBy: item.createdBy || '',
        updatedBy: caller.editor,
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
 * Deletes a saved project idea by its ID (admin-only).
 *
 * @param {string} ideaId The unique ID of the idea to remove.
 * @param {Object|string} authOrPasscode Request auth params or legacy passcode.
 * @returns {Array<Object>} Updated array of saved idea objects.
 */
function deleteIdea(ideaId, authOrPasscode) {
  const caller = requireAdminCaller_(authOrPasscode);

  const targetId = ideaId ? String(ideaId) : '';
  if (!targetId) return getIdeas();

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ideas = getIdeas().filter(function (item) {
      return item.id !== targetId;
    });
    PropertiesService.getScriptProperties().setProperty(IDEAS_PROPERTY_KEY, JSON.stringify(ideas));
    console.log('Deleted idea ' + targetId + ' by ' + caller.editor + '.');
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
function addTask(payload, authOrPasscode) {
  const caller = resolveAuthCaller_(authOrPasscode);

  const title = payload && payload.title ? String(payload.title).trim() : '';
  if (!title) {
    throw createHttpError_(400, 'Please enter a task name.');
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
      createdBy: caller.editor,
      updatedBy: caller.editor,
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
 * @param {Object|string} authOrPasscode Request auth params or legacy passcode.
 * @returns {Array<Object>} Updated array of saved tasks.
 */
function updateTask(payload, authOrPasscode) {
  const caller = resolveAuthCaller_(authOrPasscode);

  const targetId = payload && payload.id ? String(payload.id).trim() : '';
  const title = payload && payload.title ? String(payload.title).trim() : '';
  if (!targetId) throw createHttpError_(400, 'Task ID is required.');
  if (!title) throw createHttpError_(400, 'Please enter a task name.');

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
        createdBy: item.createdBy || '',
        updatedBy: caller.editor,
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
 * Deletes a saved task by ID (admin-only).
 *
 * @param {string} taskId The unique ID of the task to remove.
 * @param {Object|string} authOrPasscode Request auth params or legacy passcode.
 * @returns {Array<Object>} Updated array of saved tasks.
 */
function deleteTask(taskId, authOrPasscode) {
  requireAdminCaller_(authOrPasscode);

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
 * Reorders saved tasks according to a comma-separated list of IDs (admin-only).
 *
 * @param {string} idsCsv Comma-separated task IDs in desired order.
 * @param {Object|string} authOrPasscode Request auth params or legacy passcode.
 * @returns {Array<Object>} Reordered array of saved tasks.
 */
function reorderTasks(idsCsv, authOrPasscode) {
  requireAdminCaller_(authOrPasscode);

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
