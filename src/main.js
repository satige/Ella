import { createClient } from '@supabase/supabase-js';

const fallbackMenu = [
  { name: 'Spanakopita mit Salat', price: '8,50 €' },
  { name: 'Moussaka nach Hausart', price: '11,90 €' },
  { name: 'Horiatiki mit Feta und Oliven', price: '7,90 €' },
  { name: 'Gigantes in Tomatensauce', price: '6,90 €' },
  { name: 'Tzatziki mit frischem Brot', price: '4,90 €' }
];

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

const menuList = document.querySelector('#daily-menu-list');
const updatedLabel = document.querySelector('#menu-updated');
const menuModal = document.querySelector('#menu-item-modal');
const menuModalImage = document.querySelector('#menu-modal-image');
const menuModalTitle = document.querySelector('#menu-modal-title');
const menuModalPrice = document.querySelector('#menu-modal-price');
const menuModalClose = document.querySelector('#menu-modal-close');

function cloneDefaultSettings() {
  return {
    ...defaultSettings,
    hours: { ...defaultSettings.hours },
    gallery: defaultSettings.gallery.map((item) => ({ ...item }))
  };
}

function parseMenuItems(items) {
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

function getDemoMenu() {
  const storedItems = window.localStorage.getItem('ella-demo-menu');

  if (!storedItems) {
    return null;
  }

  try {
    const parsedItems = JSON.parse(storedItems);
    const normalizedItems = parseMenuItems(parsedItems);
    return normalizedItems.length ? normalizedItems : null;
  } catch {
    return null;
  }
}

function getDemoSettings() {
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

function setText(id, value) {
  const element = document.querySelector(`#${id}`);
  if (element) {
    element.textContent = value;
  }
}

function setLink(id, href, text) {
  const element = document.querySelector(`#${id}`);
  if (!element) {
    return;
  }

  element.href = href;
  if (text !== undefined) {
    element.textContent = text;
  }
}

function setImage(id, src) {
  const element = document.querySelector(`#${id}`);
  if (element) {
    element.src = src;
  }
}

function renderSettings(settings) {
  setText('hero-eyebrow-text', settings.heroEyebrow);
  setLink('hero-eyebrow-link', settings.mapsLink);
  setText('hero-title', settings.heroTitle);
  setText('hero-lead', settings.heroLead);

  const compactAddress = `${settings.addressLine1}, ${settings.addressLine2.replace(', Deutschland', '')}`;
  setText('hero-address-text', compactAddress);
  setLink('hero-address-link', settings.mapsLink);
  setLink('hero-route-link', settings.mapsLink);
  setText('contact-address', `${settings.businessName}\n${settings.addressLine1}\n${settings.addressLine2}`);
  document.querySelector('#contact-address').innerHTML = `${settings.businessName}<br />${settings.addressLine1}<br />${settings.addressLine2}`;

  const phoneHref = `tel:${settings.phone.replace(/\s+/g, '')}`;
  setLink('hero-phone-link', phoneHref, settings.phone);
  setLink('contact-phone-link', phoneHref, settings.phone);

  const emailText = settings.email || '[E-Mail ergänzen]';
  const emailHref = settings.email && settings.email !== '[E-Mail ergänzen]' ? `mailto:${settings.email}` : 'mailto:';
  setLink('contact-email-link', emailHref, emailText);
  setLink('contact-route-link', settings.mapsLink);

  setText('hours-monday', settings.hours.monday);
  setText('hours-tuesday', settings.hours.tuesday);
  setText('hours-wednesday', settings.hours.wednesday);
  setText('hours-thursday', settings.hours.thursday);
  setText('hours-friday', settings.hours.friday);
  setText('hours-saturday', settings.hours.saturday);
  setText('hours-sunday', settings.hours.sunday);

  settings.gallery.forEach((item, index) => {
    const imageNumber = index + 1;
    setImage(`gallery-image-${imageNumber}`, item.src);
    setText(`gallery-caption-${imageNumber}`, item.caption);
  });

  const mapQuery = encodeURIComponent(`${settings.addressLine1}, ${settings.addressLine2}`);
  const mapFrame = document.querySelector('#contact-map-frame');
  if (mapFrame) {
    mapFrame.src = `https://www.google.com/maps?q=${mapQuery}&z=15&output=embed`;
  }
}

function renderMenu(items, updatedAt) {
  menuList.innerHTML = '';

  items.forEach((item) => {
    const entry = document.createElement('li');
    entry.className = 'menu-item';
    const titleWrapper = document.createElement('div');
    titleWrapper.className = 'menu-item-copy';
    const title = document.createElement('strong');
    title.textContent = item.name;
    titleWrapper.appendChild(title);

    const price = document.createElement('span');
    price.className = 'menu-price';
    price.textContent = item.price || 'Preis folgt';

    if (item.image) {
      const trigger = document.createElement('button');
      trigger.className = 'menu-item-button';
      trigger.type = 'button';
      trigger.setAttribute('aria-label', `${item.name} ansehen`);
      trigger.append(titleWrapper, price);
      trigger.addEventListener('click', () => {
        if (!menuModal) {
          return;
        }

        menuModalImage.src = item.image;
        menuModalImage.alt = item.name;
        menuModalTitle.textContent = item.name;
        menuModalPrice.textContent = item.price || '';
        menuModal.classList.remove('hidden');
        document.body.classList.add('modal-open');
      });
      entry.appendChild(trigger);
    } else {
      entry.append(titleWrapper, price);
    }

    menuList.appendChild(entry);
  });

  if (updatedAt) {
    updatedLabel.textContent = `Zuletzt aktualisiert: ${new Intl.DateTimeFormat('de-DE', {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(new Date(updatedAt))}`;
  } else {
    updatedLabel.textContent = 'Heute frisch für Sie zusammengestellt';
  }
}

if (menuModal && menuModalClose) {
  menuModalClose.addEventListener('click', () => {
    menuModal.classList.add('hidden');
    document.body.classList.remove('modal-open');
  });

  menuModal.addEventListener('click', (event) => {
    if (event.target === menuModal) {
      menuModal.classList.add('hidden');
      document.body.classList.remove('modal-open');
    }
  });
}

async function loadContent() {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

  if (!url || !key) {
    renderSettings(getDemoSettings());
    renderMenu(getDemoMenu() || fallbackMenu, null);
    return;
  }

  try {
    const supabase = createClient(url, key);
    const [{ data: menuData, error: menuError }, { data: settingsData }] = await Promise.all([
      supabase.from('daily_menu').select('items, updated_at').eq('id', 1).single(),
      supabase.from('site_content').select('content').eq('id', 1).single()
    ]);

    renderSettings(mergeSettings(settingsData?.content || {}));

    if (menuError || !menuData?.items?.length) {
      renderMenu(fallbackMenu, null);
      return;
    }

    renderMenu(parseMenuItems(menuData.items.filter(Boolean)), menuData.updated_at);
  } catch {
    renderSettings(cloneDefaultSettings());
    renderMenu(fallbackMenu, null);
  }
}

renderSettings(getDemoSettings());
renderMenu(getDemoMenu() || fallbackMenu, null);
loadContent();
