import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { defaultTreeAdapter, parseFragment, serialize } from 'parse5';
import 'server-only';
import pages from './pages.json';
import { adoptableCats, catCards, catPath, catProfileMarkup } from './adoptable-cats';
import { addAppointmentBooking } from './calendar-booking.mjs';
import { visitInformation } from './visit-information.mjs';

const catPages = new Map(adoptableCats.map((cat) => [catPath(cat), {
  ...pages['/adoption'],
  cat,
  title: `Meet ${cat.name} | Pat a Cat`,
  description: cat.description.split('\n\n')[0],
}]));

export const sitePaths = [...Object.keys(pages), ...catPages.keys()];

// These sections stay in their snapshots so they can be restored later.
const hiddenSectionsByPage = {
  'home.html': new Set(['Why Us', 'Events', 'Testimonials', 'Blog', 'Faq']),
  'contact.html': new Set(['Faq']),
};

const hiddenNavLinks = new Set(['/about', '/events', '/blog']);
const bookingLink = '<a class="site-nav-button nav-booking" href="/contact#booking-form">Book your cat time</a>';
const bookingUrl = process.env.CAL_COM_BOOKING_URL?.trim()
  || 'https://cal.com/patacatsgapptbookings-8o9oay/book-your-cat-time';

const footerSocialUrls = new Map([
  ['https://instagram.com', 'https://www.instagram.com/patacatsg/?hl=en'],
  ['https://facebook.com', 'https://www.facebook.com/patacatsg/'],
  ['https://x.com', 'https://www.tiktok.com/@patacatsg'],
]);

const tiktokIcon = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false" style="display:block;fill:var(--brand-ink)">'
  + '<path d="M19.589 6.686a4.793 4.793 0 0 1-3.77-4.245V2h-3.445v13.672a2.896 2.896 0 0 1-5.201 1.743 2.895 2.895 0 0 1 2.31-4.637c.298 0 .594.044.88.132V9.4a6.33 6.33 0 0 0-1.1-.064 6.346 6.346 0 0 0-4.86 10.466A6.349 6.349 0 0 0 15.82 15.7V8.686a8.2 8.2 0 0 0 4.773 1.526V6.79c-.337 0-.673-.034-1.004-.104z"></path></svg>';

export function getPage(slug) {
  const pathname = '/' + (slug ?? []).join('/');
  return catPages.get(pathname) ?? (Object.hasOwn(pages, pathname) ? pages[pathname] : null);
}

function replaceContents(node, markup) {
  for (const child of [...node.childNodes]) defaultTreeAdapter.detachNode(child);
  for (const child of parseFragment(markup).childNodes) defaultTreeAdapter.appendChild(node, child);
}

function textContent(node) {
  return node.value ?? node.childNodes?.map(textContent).join('') ?? '';
}

function standardizeNavButton(link) {
  const face = link.childNodes.find((child) => child.tagName === 'button');
  if (!face) return;

  const label = textContent(face).trim();
  link.attrs = link.attrs.filter(({ name }) =>
    !['class', 'style', 'data-framer-name', 'data-highlight', 'data-reset'].includes(name));
  link.attrs.push({ name: 'class', value: 'site-nav-button' });
  for (const child of [...link.childNodes]) defaultTreeAdapter.detachNode(child);
  defaultTreeAdapter.insertText(link, label);
}

function updateFooter(node) {
  const classes = node.attrs?.find(({ name }) => name === 'class')?.value.split(/\s+/);
  if (classes?.includes('framer-1lc6f66') || classes?.includes('framer-1qbjkyf')) {
    // Omit the imported tagline and newsletter signup blocks.
    defaultTreeAdapter.detachNode(node);
    return;
  }

  if (node.tagName !== 'a') {
    for (const child of [...(node.childNodes ?? [])]) updateFooter(child);
    if (node.attrs?.some(({ name, value }) => name === 'data-framer-name' && value === 'Social Links')) {
      const [group] = parseFragment('<div class="footer-social"><p>Follow us</p></div>').childNodes;
      defaultTreeAdapter.insertBefore(node.parentNode, group, node);
      defaultTreeAdapter.detachNode(node);
      defaultTreeAdapter.appendChild(group, node);
    }
    return;
  }

  standardizeNavButton(node);
  const href = node.attrs.find(({ name }) => name === 'href');
  if (href?.value === '/about') {
    href.value = '/#our-heritage';
    node.attrs = node.attrs.filter(({ name }) => name !== 'aria-current' && name !== 'data-framer-page-link-current');
    return;
  }
  if (href?.value === '/contact') {
    href.value = '/contact#contact-details';
    const item = node.parentNode;
    if (item.tagName === 'li') {
      const [booking] = parseFragment(`<li>${bookingLink}</li>`).childNodes;
      defaultTreeAdapter.appendChild(item.parentNode, booking);
    } else {
      const [booking] = parseFragment(bookingLink).childNodes;
      defaultTreeAdapter.insertBefore(item.parentNode, booking, item);
    }
    return;
  }
  if (href?.value === '/events' || href?.value === '/blog') {
    defaultTreeAdapter.detachNode(node.parentNode);
    return;
  }
  if (href?.value === 'https://threads.net') {
    defaultTreeAdapter.detachNode(node);
    return;
  }

  const socialUrl = footerSocialUrls.get(href?.value);
  if (!socialUrl) return;

  if (href.value === 'https://x.com') {
    for (const attr of node.attrs) {
      if (attr.name === 'aria-label' || attr.name === 'data-framer-name') attr.value = 'TikTok';
    }
    const [icon] = parseFragment(tiktokIcon).childNodes;
    for (const child of [...node.childNodes]) defaultTreeAdapter.detachNode(child);
    defaultTreeAdapter.appendChild(node, icon);
  }

  href.value = socialUrl;
  node.attrs.push({ name: 'rel', value: 'noopener noreferrer' });
}

function updateSnapshot(node, page, visitCta) {
  if (page.cat && node.attrs?.some(({ name }) => name === 'data-framer-root')) {
    replaceContents(node, catProfileMarkup(page.cat));
    return;
  }

  const catListing = node.attrs?.find(({ name }) => name === 'data-adoptable-cats')?.value;
  if (catListing) {
    replaceContents(node, catCards(catListing === 'featured' ? adoptableCats.slice(0, 4) : adoptableCats));
    return;
  }

  const hiddenSections = hiddenSectionsByPage[page.filename];
  if (hiddenSections && node.tagName === 'section' && node.attrs.some(({ name, value }) =>
    name === 'data-framer-name' && hiddenSections.has(value))) {
    defaultTreeAdapter.detachNode(node);
    return;
  }

  if (page.filename === 'contact.html' && node.tagName === 'section' && node.attrs.some(({ name, value }) =>
    name === 'data-framer-name' && value === 'Details')) {
    node.attrs.push({ name: 'id', value: 'contact-details' });
  }

  if (node.tagName === 'nav' && node.attrs.some(({ name, value }) =>
    name === 'data-framer-name' && value === 'Links')) {
    for (const item of [...node.childNodes]) {
      const link = item.childNodes?.find((child) => child.tagName === 'a');
      const href = link?.attrs.find(({ name }) => name === 'href');
      if (hiddenNavLinks.has(href?.value)) {
        defaultTreeAdapter.detachNode(item);
        continue;
      }
      if (link) standardizeNavButton(link);
      if (href?.value === '/contact') {
        href.value = '/contact#contact-details';
        const [support, booking, instagram] = parseFragment(
          '<a class="site-nav-button" href="/support">Support</a>'
          + bookingLink
          + '<a class="site-nav-button" href="https://www.instagram.com/patacatsg/" target="_blank" rel="noopener noreferrer">Instagram</a>',
        ).childNodes;
        if (page.filename === 'support.html') support.attrs.push({ name: 'aria-current', value: 'page' });
        defaultTreeAdapter.insertBefore(node, support, item);
        defaultTreeAdapter.insertBefore(node, booking, item);
        const nextItem = node.childNodes[node.childNodes.indexOf(item) + 1];
        if (nextItem) defaultTreeAdapter.insertBefore(node, instagram, nextItem);
        else defaultTreeAdapter.appendChild(node, instagram);
      }
    }
    return;
  }

  if (node.tagName === 'footer') {
    updateFooter(node);
    return;
  }

  if (node.attrs?.some(({ name, value }) => name === 'data-framer-name' && value === 'CTA Content')) {
    const container = node.parentNode;
    const background = container.childNodes.find((child) => child.attrs?.some(({ name, value }) =>
      name === 'data-framer-name' && value === 'Footer Background Image'));
    if (background) defaultTreeAdapter.detachNode(background);
    defaultTreeAdapter.insertBefore(container, visitCta, node);
    defaultTreeAdapter.detachNode(node);
    return;
  }

  for (const child of [...(node.childNodes ?? [])]) updateSnapshot(child, page, visitCta);
}

export async function readPageMarkup(page) {
  const snapshots = join(process.cwd(), 'lib', 'snapshots');
  const [snapshot, ctaMarkup] = await Promise.all([
    readFile(join(snapshots, page.filename), 'utf8'),
    readFile(join(snapshots, 'visit-cta.html'), 'utf8'),
  ]);
  const document = parseFragment(snapshot);
  const [visitCta] = parseFragment(ctaMarkup).childNodes;
  updateSnapshot(document, page, visitCta);
  const markup = serialize(document);
  if (page.filename === 'contact.html') {
    return addAppointmentBooking(
      markup.replace('<!-- visit-information -->', visitInformation()),
      bookingUrl,
    );
  }
  return markup;
}
