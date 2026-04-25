import { createClient } from '@supabase/supabase-js';

const defaultSettings = {
  heroEyebrow: 'Hannover, Kattenbrookstrift 173',
  heroTitle: 'Griechische Feinkost für jeden Tag.',
  heroLead:
    'Bei Ella finden Sie ausgesuchte Produkte, mediterrane Spezialitäten und ein kleines frisches Tagesmenü in persönlicher Atmosphäre.',
  businessName: 'Ella Griechische Produkte & Feinkost',
  addressLine1: 'Kattenbrookstrift 173',
  addressLine2: '30539 Hannover, Deutschland',
  phone: '+49 1590 1448725',
  email: '[E-Mail ergänzen]',
  mapsLink: 'https://share.google/vrmXGLfOa2gCdiiVt',
  hours: {
    monday: '10:00 - 19:00',
    tuesday: '10:00 - 19:00',
    wednesday: '10:00 - 19:00',
    thursday: '10:00 - 19:00',
    friday: '10:00 - 19:00',
    saturday: '10:00 - 18:00',
    sunday: 'Geschlossen'
  },
  gallery: [
    {
      src: '/placeholders/olive-counter.svg',
      caption: 'Außenansicht und Eingangsbereich'
    },
    {
      src: '/placeholders/feinkost-shelf.svg',
      caption: 'Feinkost und ausgewählte Produkte'
    },
    {
      src: '/placeholders/menu-board.svg',
      caption: 'Tagesangebot und frische Gerichte'
    }
  ]
};

const loginForm = document.querySelector('#login-form');
const menuForm = document.querySelector('#menu-form');
const settingsForm = document.querySelector('#settings-form');
const loginCard = document.querySelector('#login-card');
const adminGrid = document.querySelector('.admin-grid');
const logoutButton = document.querySelector('#logout-button');
const menuEditorCard = document.querySelector('#menu-editor-card');
const settingsEditorCard = document.querySelector('#settings-editor-card');
const statusMessage = document.querySelector('#status-message');
const passwordFieldWrap = document.querySelector('#password-field-wrap');
const loginSubmitButton = document.querySelector('#login-submit-button');
const uploadButtons = Array.from(document.querySelectorAll('.upload-button'));
const fileInputs = Array.from(document.querySelectorAll('input[type="file"]'));
let filePickerButtons = [];

const menuRows = Array.from(menuForm.querySelectorAll('.menu-admin-row')).map((row) => ({
  name: row.querySelector('input[id$="-name"]'),
  price: row.querySelector('input[id$="-price"]'),
  image: row.querySelector('input[id$="-image"]'),
  preview: row.querySelector('.admin-image-preview')
}));

const itemInputs = menuRows.flatMap((row) => [row.name, row.price, row.image]);
const settingsInputs = Array.from(settingsForm.querySelectorAll('input, textarea'));

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const siteUrl = import.meta.env.VITE_SITE_URL || window.location.origin;
const storageBucket = import.meta.env.VITE_SUPABASE_STORAGE_BUCKET || 'site-media';
const allowedAdminEmails = String(import.meta.env.VITE_ADMIN_EMAILS || '')
  .split(',')
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean);
const demoCredentials = {
  email: 'demo@ella.local',
  password: 'ella-demo-2026'
};

let supabase;
let demoMode = false;
let demoSetupDone = false;

function cloneDefaultSettings() {
  return {
    ...defaultSettings,
    hours: { ...defaultSettings.hours },
    gallery: defaultSettings.gallery.map((item) => ({ ...item }))
  };
}

function parseMenuItems(items = []) {
  return items
    .map((item) => {
      if (typeof item === 'string') {
        const value = item.trim();

        if (value.startsWith('{') && value.endsWith('}')) {
          try {
            const parsed = JSON.parse(value);
            return {
              name: String(parsed.name || '').trim(),
              price: String(parsed.price || '').trim(),
              image: String(parsed.image || '').trim()
            };
          } catch {
            return { name: '', price: '', image: '' };
          }
        }

        const [name, price, image] = value.split('|');
        return {
          name: name?.trim() || '',
          price: price?.trim() || '',
          image: image?.trim() || ''
        };
      }

      return {
        name: item?.name?.trim?.() || '',
        price: item?.price?.trim?.() || '',
        image: item?.image?.trim?.() || ''
      };
    })
    .filter((item) => item.name);
}

function serializeMenuItems(items) {
  return items.map((item) =>
    JSON.stringify({
      name: item.name,
      price: item.price,
      image: item.image || ''
    })
  );
}

function mergeSettings(rawSettings = {}) {
  const merged = cloneDefaultSettings();

  Object.assign(merged, rawSettings);

  if (rawSettings.hours) {
    merged.hours = {
      ...defaultSettings.hours,
      ...rawSettings.hours
    };
  }

  if (Array.isArray(rawSettings.gallery)) {
    merged.gallery = defaultSettings.gallery.map((item, index) => ({
      ...item,
      ...(rawSettings.gallery[index] || {})
    }));
  }

  return merged;
}

function setStatus(message) {
  statusMessage.textContent = message;
}

function isAllowedAdminEmail(email) {
  if (!allowedAdminEmails.length) {
    return true;
  }

  return allowedAdminEmails.includes(String(email || '').trim().toLowerCase());
}

function setPreview(previewElement, src) {
  if (!previewElement) {
    return;
  }

  if (!src) {
    previewElement.classList.add('hidden');
    previewElement.removeAttribute('src');
    return;
  }

  previewElement.src = src;
  previewElement.classList.remove('hidden');
}

function syncMenuPreviews() {
  menuRows.forEach((row) => {
    setPreview(row.preview, row.image.value.trim());
  });
}

function syncGalleryPreviews() {
  [1, 2, 3].forEach((index) => {
    const imageInput = settingsForm.elements[`gallery_image_${index}`];
    const preview = document.querySelector(`#gallery-image-${index}-preview`);
    setPreview(preview, imageInput.value.trim());
  });
}

function setEditorEnabled(enabled) {
  [...itemInputs, ...settingsInputs].forEach((input) => {
    input.disabled = !enabled;
  });

  uploadButtons.forEach((button) => {
    button.disabled = !enabled;
  });

  fileInputs.forEach((input) => {
    input.disabled = !enabled;
  });

  filePickerButtons.forEach((button) => {
    button.disabled = !enabled;
  });

  menuForm.querySelector('button[type="submit"]').disabled = !enabled;
  settingsForm.querySelector('button[type="submit"]').disabled = !enabled;
  logoutButton.classList.toggle('hidden', !enabled);
  loginCard.classList.toggle('hidden', enabled);
  adminGrid.classList.toggle('admin-grid-authenticated', enabled);
  menuEditorCard.classList.toggle('hidden', !enabled);
  settingsEditorCard.classList.toggle('hidden', !enabled);
}

function enhanceFileInputs() {
  filePickerButtons = fileInputs.map((input, index) => {
    const picker = document.createElement('div');
    picker.className = 'file-picker';

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'file-picker-button';
    button.textContent = 'Datei wählen';

    const fileName = document.createElement('span');
    fileName.className = 'file-picker-name';
    fileName.textContent = 'Keine Datei gewählt';

    if (!input.id) {
      input.id = `file-input-${index + 1}`;
    }

    input.classList.add('visually-hidden-file');
    picker.append(button, fileName);
    input.insertAdjacentElement('afterend', picker);

    button.addEventListener('click', () => {
      input.click();
    });

    input.addEventListener('change', () => {
      const selectedName = input.files?.[0]?.name || 'Keine Datei gewählt';
      fileName.textContent = selectedName;
    });

    return button;
  });
}

function setupDemoMode() {
  if (demoSetupDone) {
    return;
  }

  demoSetupDone = true;
  demoMode = true;
  passwordFieldWrap.classList.remove('hidden');
  loginSubmitButton.textContent = 'Mit Demo-Zugang anmelden';
  setStatus('Demo-Modus aktiv. Mit Testzugang anmelden, um Tagesmenü und Seiteninhalte lokal zu bearbeiten.');
}

function setupPasswordMode() {
  passwordFieldWrap.classList.remove('hidden');
  loginSubmitButton.textContent = 'Anmelden';
}

function loadDemoMenu() {
  const storedItems = window.localStorage.getItem('ella-demo-menu');
  const parsedItems = storedItems ? parseMenuItems(JSON.parse(storedItems)) : [];

  menuRows.forEach((row, index) => {
    const item = parsedItems[index] || { name: '', price: '', image: '' };
    row.name.value = item.name;
    row.price.value = item.price;
    row.image.value = item.image;
  });

  syncMenuPreviews();
}

function loadDemoSettings() {
  const storedSettings = window.localStorage.getItem('ella-demo-settings');

  if (!storedSettings) {
    return cloneDefaultSettings();
  }

  try {
    return mergeSettings(JSON.parse(storedSettings));
  } catch {
    return cloneDefaultSettings();
  }
}

function fillSettingsForm(settings) {
  settingsForm.elements.hero_eyebrow.value = settings.heroEyebrow;
  settingsForm.elements.hero_title.value = settings.heroTitle;
  settingsForm.elements.hero_lead.value = settings.heroLead;
  settingsForm.elements.business_name.value = settings.businessName;
  settingsForm.elements.address_line_1.value = settings.addressLine1;
  settingsForm.elements.address_line_2.value = settings.addressLine2;
  settingsForm.elements.phone.value = settings.phone;
  settingsForm.elements.email.value = settings.email === '[E-Mail ergänzen]' ? '' : settings.email;
  settingsForm.elements.maps_link.value = settings.mapsLink;
  settingsForm.elements.hours_monday.value = settings.hours.monday;
  settingsForm.elements.hours_tuesday.value = settings.hours.tuesday;
  settingsForm.elements.hours_wednesday.value = settings.hours.wednesday;
  settingsForm.elements.hours_thursday.value = settings.hours.thursday;
  settingsForm.elements.hours_friday.value = settings.hours.friday;
  settingsForm.elements.hours_saturday.value = settings.hours.saturday;
  settingsForm.elements.hours_sunday.value = settings.hours.sunday;

  settings.gallery.forEach((item, index) => {
    const imageNumber = index + 1;
    settingsForm.elements[`gallery_image_${imageNumber}`].value = item.src;
    settingsForm.elements[`gallery_caption_${imageNumber}`].value = item.caption;
  });

  syncGalleryPreviews();
}

function collectSettingsForm() {
  return mergeSettings({
    heroEyebrow: settingsForm.elements.hero_eyebrow.value.trim(),
    heroTitle: settingsForm.elements.hero_title.value.trim(),
    heroLead: settingsForm.elements.hero_lead.value.trim(),
    businessName: settingsForm.elements.business_name.value.trim(),
    addressLine1: settingsForm.elements.address_line_1.value.trim(),
    addressLine2: settingsForm.elements.address_line_2.value.trim(),
    phone: settingsForm.elements.phone.value.trim(),
    email: settingsForm.elements.email.value.trim() || '[E-Mail ergänzen]',
    mapsLink: settingsForm.elements.maps_link.value.trim() || defaultSettings.mapsLink,
    hours: {
      monday: settingsForm.elements.hours_monday.value.trim(),
      tuesday: settingsForm.elements.hours_tuesday.value.trim(),
      wednesday: settingsForm.elements.hours_wednesday.value.trim(),
      thursday: settingsForm.elements.hours_thursday.value.trim(),
      friday: settingsForm.elements.hours_friday.value.trim(),
      saturday: settingsForm.elements.hours_saturday.value.trim(),
      sunday: settingsForm.elements.hours_sunday.value.trim()
    },
    gallery: [1, 2, 3].map((index) => ({
      src: settingsForm.elements[`gallery_image_${index}`].value.trim() || defaultSettings.gallery[index - 1].src,
      caption:
        settingsForm.elements[`gallery_caption_${index}`].value.trim() ||
        defaultSettings.gallery[index - 1].caption
    }))
  });
}

function toSafeFilename(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Datei konnte nicht gelesen werden.'));
    reader.readAsDataURL(file);
  });
}

async function uploadImage(file, folder) {
  if (!file) {
    throw new Error('Bitte zuerst eine Bilddatei auswählen.');
  }

  if (demoMode) {
    return readFileAsDataUrl(file);
  }

  const extension = file.name.split('.').pop() || 'jpg';
  const safeName = toSafeFilename(file.name.replace(/\.[^.]+$/, '')) || 'bild';
  const filePath = `${folder}/${Date.now()}-${safeName}.${extension}`;

  const { error } = await supabase.storage.from(storageBucket).upload(filePath, file, {
    cacheControl: '3600',
    upsert: true
  });

  if (error) {
    throw new Error(`Upload fehlgeschlagen: ${error.message}`);
  }

  const { data } = supabase.storage.from(storageBucket).getPublicUrl(filePath);
  return data.publicUrl;
}

async function handleUploadButton(button) {
  const fileInputId = button.dataset.fileInput;
  const urlInputId = button.dataset.urlInput;
  const previewId = button.dataset.previewId;
  const folder = button.dataset.folder || 'media';

  const fileInput = document.querySelector(`#${fileInputId}`);
  const urlInput = document.querySelector(`#${urlInputId}`);
  const preview = document.querySelector(`#${previewId}`);
  const file = fileInput?.files?.[0];

  if (!file || !urlInput) {
    setStatus('Bitte zuerst ein Bild auswählen.');
    return;
  }

  button.disabled = true;

  try {
    setStatus('Bild wird hochgeladen...');
    const uploadedUrl = await uploadImage(file, folder);
    urlInput.value = uploadedUrl;
    setPreview(preview, uploadedUrl);
    setStatus('Bild erfolgreich hochgeladen.');
  } catch (error) {
    setStatus(error.message || 'Upload fehlgeschlagen.');
  } finally {
    button.disabled = false;
  }
}

async function loadMenu() {
  if (demoMode) {
    loadDemoMenu();
    setStatus('Demo-Anmeldung aktiv. Das Tagesmenü und die Seiteninhalte können jetzt lokal bearbeitet werden.');
    return;
  }

  const { data, error } = await supabase.from('daily_menu').select('items').eq('id', 1).single();

  if (error) {
    setStatus('Das Menü konnte nicht geladen werden. Bitte Supabase-Einstellungen prüfen.');
    return;
  }

  const parsedItems = parseMenuItems(data?.items || []);
  menuRows.forEach((row, index) => {
    const item = parsedItems[index] || { name: '', price: '', image: '' };
    row.name.value = item.name;
    row.price.value = item.price;
    row.image.value = item.image;
  });

  syncMenuPreviews();
}

async function loadSettings() {
  if (demoMode) {
    fillSettingsForm(loadDemoSettings());
    return;
  }

  const { data } = await supabase.from('site_content').select('content').eq('id', 1).single();
  fillSettingsForm(mergeSettings(data?.content || {}));
}

async function signInWithPassword(email, password) {
  if (!isAllowedAdminEmail(email)) {
    setStatus('Diese E-Mail ist nicht für den Admin-Bereich freigegeben.');
    return;
  }

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    if (/invalid login credentials/i.test(error.message)) {
      setStatus('Login fehlgeschlagen. Bitte E-Mail und Passwort prüfen.');
      return;
    }

    setStatus(`Anmeldung fehlgeschlagen: ${error.message}`);
    return;
  }
}

async function handleAuthenticatedSession(session) {
  const email = session?.user?.email || '';

  if (!isAllowedAdminEmail(email)) {
    await supabase.auth.signOut();
    setEditorEnabled(false);
    setStatus('Diese E-Mail ist nicht für den Admin-Bereich freigegeben.');
    return false;
  }

  setEditorEnabled(true);
  await Promise.all([loadMenu(), loadSettings()]);
  setStatus(`Angemeldet als ${email}. Tagesmenü, Fotos und Seiteninhalte können jetzt bearbeitet werden.`);
  return true;
}

async function saveMenu() {
  const items = menuRows
    .map((row) => ({
      name: row.name.value.trim(),
      price: row.price.value.trim(),
      image: row.image.value.trim()
    }))
    .filter((item) => item.name);

  const serializedItems = serializeMenuItems(items);

  if (demoMode) {
    window.localStorage.setItem('ella-demo-menu', JSON.stringify(serializedItems));
    setStatus('Demo-Tagesmenü gespeichert. Startseite neu laden, um die Änderungen zu sehen.');
    return;
  }

  const { error } = await supabase.from('daily_menu').upsert({
    id: 1,
    items: serializedItems,
    updated_at: new Date().toISOString()
  });

  if (error) {
    setStatus('Speichern fehlgeschlagen. Bitte Rechte und Tabelle prüfen.');
    return;
  }

  setStatus('Tagesmenü gespeichert. Die Website aktualisiert sich nach dem Neuladen.');
}

async function saveSettings() {
  const settings = collectSettingsForm();

  if (demoMode) {
    window.localStorage.setItem('ella-demo-settings', JSON.stringify(settings));
    setStatus('Seiteninhalte gespeichert. Startseite neu laden, um die Änderungen zu sehen.');
    return;
  }

  const { error } = await supabase.from('site_content').upsert({
    id: 1,
    content: settings,
    updated_at: new Date().toISOString()
  });

  if (error) {
    setStatus('Seiteninhalte konnten nicht gespeichert werden. Bitte Tabelle und Rechte prüfen.');
    return;
  }

  setStatus('Seiteninhalte gespeichert. Die Website aktualisiert sich nach dem Neuladen.');
}

async function handleSession() {
  if (!url || !key) {
    setupDemoMode();
    setEditorEnabled(false);
    return;
  }

  supabase = createClient(url, key);
  const {
    data: { session }
  } = await supabase.auth.getSession();

  if (!session) {
    setStatus('Noch nicht angemeldet. Bitte mit E-Mail und Passwort anmelden, um Inhalte zu bearbeiten.');
    setEditorEnabled(false);
    return;
  }

  await handleAuthenticatedSession(session);
}

menuRows.forEach((row) => {
  row.image.addEventListener('input', () => {
    setPreview(row.preview, row.image.value.trim());
  });
});

[1, 2, 3].forEach((index) => {
  const imageInput = settingsForm.elements[`gallery_image_${index}`];
  const preview = document.querySelector(`#gallery-image-${index}-preview`);

  imageInput.addEventListener('input', () => {
    setPreview(preview, imageInput.value.trim());
  });
});

uploadButtons.forEach((button) => {
  button.addEventListener('click', async () => {
    await handleUploadButton(button);
  });
});

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const formData = new FormData(loginForm);

  if (demoMode) {
    const email = String(formData.get('email') || '').trim();
    const password = String(formData.get('password') || '');

    if (email !== demoCredentials.email || password !== demoCredentials.password) {
      setStatus('Demo-Zugang ungültig. Bitte die Test-Zugangsdaten verwenden.');
      return;
    }

    window.localStorage.setItem('ella-demo-auth', 'true');
    setEditorEnabled(true);
    await Promise.all([loadMenu(), loadSettings()]);
    return;
  }

  if (!supabase) {
    supabase = createClient(url, key);
  }

  await signInWithPassword(
    String(formData.get('email') || '').trim(),
    String(formData.get('password') || '')
  );
});

menuForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  await saveMenu();
});

settingsForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  await saveSettings();
});

logoutButton.addEventListener('click', async () => {
  if (demoMode) {
    window.localStorage.removeItem('ella-demo-auth');
    setEditorEnabled(false);
    setStatus('Abgemeldet.');
    return;
  }

  await supabase.auth.signOut();
  setEditorEnabled(false);
  setStatus('Abgemeldet.');
});

setEditorEnabled(false);
enhanceFileInputs();
setupPasswordMode();
handleSession();

if (!url || !key) {
  if (window.localStorage.getItem('ella-demo-auth') === 'true') {
    setEditorEnabled(true);
    Promise.all([loadMenu(), loadSettings()]);
  }
} else {
  if (!supabase) {
    supabase = createClient(url, key);
  }

  supabase.auth.onAuthStateChange(async (event, session) => {
    if (event === 'SIGNED_OUT') {
      setEditorEnabled(false);
      setStatus('Abgemeldet.');
      return;
    }

    if (!session) {
      return;
    }

    await handleAuthenticatedSession(session);
  });
}
