'use client';

import { useEffect, useRef } from 'react';
import { connectScrollEffects } from './scroll-effects';

const faqAnswers = [
  'Browse our adoptable cats, send an inquiry about the cat you’d like to meet, and our team will guide you through the next steps.',
  'Visit our Adoption page to see the cats currently available and learn about their personalities and care needs.',
  'Every adoption includes a health check, vaccinations, microchip, and post-adoption guidance.',
  "Please bring a valid photo ID and any required documents. We'll guide you through the rest.",
  'Yes. Foster families give cats a safe, temporary home while they wait for adoption.',
  'Complete our volunteer application, attend a short orientation, and start making a difference.',
  'You can donate online, sponsor a cat, or contribute cat food and shelter supplies.',
  'Yes. We take in rescued and surrendered cats as space allows. Contact us to ask about intake.',
];

function makeKeyboardButton(element, label, action, signal) {
  element.setAttribute('role', 'button');
  element.tabIndex = 0;
  if (label) element.setAttribute('aria-label', label);
  element.addEventListener('click', action, { signal });
  element.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    action();
  }, { signal });
}

function connectNavigation(root, signal) {
  for (const [index, trigger] of [...root.querySelectorAll('[data-framer-name="Hamburger Menu Icon"]')].entries()) {
    const mobile = trigger.closest('nav[data-framer-name="Phone"]');
    const desktopLinks = root.querySelector('nav[data-framer-name="Desktop"] nav[data-framer-name="Links"]');
    if (!mobile || !desktopLinks) continue;

    const panel = desktopLinks.cloneNode(true);
    panel.id = 'mobile-navigation-' + index;
    panel.dataset.safetailsMenu = '';
    panel.hidden = true;
    const homeLink = document.createElement('a');
    homeLink.className = 'site-nav-button';
    homeLink.href = '/';
    homeLink.textContent = 'Home';
    if (window.location.pathname === '/') homeLink.setAttribute('aria-current', 'page');
    panel.prepend(homeLink);

    trigger.closest('nav').append(panel);
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', panel.id);

    const setOpen = (open) => {
      panel.hidden = !open;
      trigger.setAttribute('aria-expanded', String(open));
      trigger.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
      mobile.classList.toggle('framer-v-1x7tmf8', !open);
      mobile.classList.toggle('framer-v-1qcy79f', open);
      mobile.dataset.framerName = open ? 'Phone Open' : 'Phone';
      const [bottom, top] = trigger.children;
      bottom.style.transform = open ? 'rotate(-45deg)' : '';
      top.style.transform = open ? 'rotate(45deg)' : '';
    };

    makeKeyboardButton(trigger, 'Open navigation', () => setOpen(panel.hidden), signal);
    root.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || panel.hidden) return;
      setOpen(false);
      trigger.focus();
    }, { signal });
    root.addEventListener('click', (event) => {
      if (!panel.hidden && !mobile.contains(event.target)) setOpen(false);
    }, { signal });
    panel.addEventListener('click', (event) => {
      if (event.target.closest('a')) setOpen(false);
    }, { signal });
  }
}

function connectFaq(root, signal) {
  const questions = root.querySelectorAll('[data-framer-name="Question"][data-highlight]');
  for (const [index, question] of [...questions].entries()) {
    const heading = question.querySelector('h5');
    const number = Number.parseInt(heading?.textContent, 10);
    const copy = faqAnswers[number - 1];
    if (!copy) continue;

    const panel = document.createElement('div');
    panel.id = 'faq-answer-' + index;
    panel.dataset.safetailsFaqPanel = '';
    panel.setAttribute('aria-hidden', 'true');
    const clip = document.createElement('div');
    clip.className = 'faq-panel-clip';
    const details = document.createElement('div');
    details.className = 'faq-panel-details';

    const answer = document.createElement('div');
    answer.className = 'framer-rmybxn';
    const content = document.createElement('div');
    content.className = 'framer-ykog1u';
    const paragraph = document.createElement('p');
    paragraph.className = 'framer-text framer-styles-preset-bg4wuc';
    paragraph.textContent = copy;
    content.append(paragraph);
    answer.append(content);

    const divider = document.createElement('div');
    divider.className = 'framer-j8ehpw';
    divider.style.backgroundColor = 'var(--token-ca346f23-9e5c-4cce-84ae-7f6d71fe139e, rgba(0, 0, 0, 0.1))';
    details.append(divider, answer);
    clip.append(details);
    panel.append(clip);
    question.append(panel);
    question.dataset.safetailsFaq = '';
    question.setAttribute('aria-expanded', 'false');
    question.setAttribute('aria-controls', panel.id);
    makeKeyboardButton(question, heading.textContent, () => {
      const expanded = question.getAttribute('aria-expanded') !== 'true';
      question.setAttribute('aria-expanded', String(expanded));
      panel.setAttribute('aria-hidden', String(!expanded));
    }, signal);
  }
}

function connectSlideshows(root, signal) {
  for (const controls of root.querySelectorAll('.framer--slideshow-controls')) {
    const track = controls.parentElement.querySelector('ul');
    const viewport = track?.parentElement;
    if (!track || !viewport) continue;
    const uniqueSlides = new Set();
    for (const item of [...track.children]) {
      const key = item.querySelector('a')?.getAttribute('href');
      if (key && uniqueSlides.has(key)) item.remove();
      else uniqueSlides.add(key);
    }

    const slides = [...track.querySelectorAll(':scope > li > div')];
    if (!slides.length) continue;
    viewport.style.overflow = 'hidden';
    track.style.transition = 'transform 260ms ease';
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) track.style.transition = 'none';

    let current = 0;
    let start = null;
    let dragged = false;
    const advance = (step) => {
      const width = slides[0].getBoundingClientRect().width;
      if (!width) return;
      const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
      const visible = Math.max(1, Math.round((viewport.clientWidth + gap) / (width + gap)));
      const last = Math.max(0, slides.length - visible);
      current = (current + step + last + 1) % (last + 1);
      track.style.transform = 'translateX(' + (-current * (width + gap)) + 'px)';
    };

    controls.querySelector('[aria-label="Previous"]')?.addEventListener('click', () => advance(-1), { signal });
    controls.querySelector('[aria-label="Next"]')?.addEventListener('click', () => advance(1), { signal });
    viewport.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      start = event.clientX;
      dragged = false;
    }, { signal });
    viewport.addEventListener('pointerup', (event) => {
      if (start === null) return;
      const distance = event.clientX - start;
      start = null;
      dragged = Math.abs(distance) > 40;
      if (dragged) advance(distance < 0 ? 1 : -1);
    }, { signal });
    viewport.addEventListener('pointercancel', () => { start = null; }, { signal });
    viewport.addEventListener('click', (event) => {
      if (dragged) event.preventDefault();
      dragged = false;
    }, { capture: true, signal });
    window.addEventListener('resize', () => {
      current = 0;
      track.style.transform = 'none';
    }, { signal });
  }
}

function connectMarquees(root) {
  for (const track of root.querySelectorAll('ul')) {
    if (track.children.length !== 1 || !track.style.transform.startsWith('translateX')) continue;
    const clone = track.firstElementChild.cloneNode(true);
    clone.setAttribute('aria-hidden', 'true');
    track.append(clone);
    track.dataset.safetailsTrack = '';
  }
}

function openEmail(subject, fields, element, recipient = 'hello@safetails.org') {
  let status = element.querySelector('[data-safetails-status]');
  if (!status) {
    status = document.createElement('p');
    status.className = 'framer-text';
    status.dataset.safetailsStatus = '';
    status.setAttribute('role', 'status');
    element.append(status);
  }
  status.textContent = 'An email draft is ready to send in your mail app.';
  const body = fields.map(([key, value]) => key + ': ' + value).join('\n');
  window.location.href = 'mailto:' + recipient + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
}

function connectForms(root, signal) {
  for (const form of root.querySelectorAll('form')) {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const subject = form.querySelector('button[type="submit"]')?.textContent.trim() || 'Pat a Cat inquiry';
      const fields = [...new FormData(form)].filter(([, value]) => value !== '');
      openEmail(subject, fields, form, form.dataset.emailRecipient);
    }, { signal });
  }

  for (const input of root.querySelectorAll('input[placeholder="Enter your email"]')) {
    if (input.form) continue;
    const wrapper = input.closest('label');
    const button = wrapper?.querySelector('button');
    if (!button) continue;
    button.setAttribute('aria-label', 'Subscribe to the newsletter');
    const subscribe = (event) => {
      event.preventDefault();
      if (input.reportValidity()) openEmail('Pat a Cat newsletter signup', [['Email', input.value]], wrapper);
    };
    button.addEventListener('click', subscribe, { signal });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') subscribe(event);
    }, { signal });
  }
}

function connectBookingCalendar(root) {
  const calendar = root.querySelector('[data-booking-path]');
  if (!calendar) return;

  const origin = 'https://app.cal.com';
  if (!window.Cal) {
    // Cal.com's embed script processes this queue when it loads.
    const cal = (...command) => cal.q.push(command);
    cal.q = [];
    cal.ns = {};
    cal.loaded = true;
    window.Cal = cal;

    const script = document.createElement('script');
    script.src = `${origin}/embed/embed.js`;
    script.addEventListener('error', () => {
      if (window.Cal === cal) delete window.Cal;
      script.remove();
    }, { once: true });
    document.head.append(script);
  }

  const brand = getComputedStyle(calendar);
  const ink = brand.getPropertyValue('--brand-ink').trim();
  const teal = brand.getPropertyValue('--brand-teal-dark').trim();
  const paper = brand.getPropertyValue('--brand-paper').trim();
  const mint = brand.getPropertyValue('--brand-mint').trim();

  window.Cal('init', { origin });
  window.Cal('inline', {
    elementOrSelector: calendar,
    calLink: calendar.dataset.bookingPath,
    config: { layout: 'month_view', theme: 'light' },
  });
  window.Cal('ui', {
    theme: 'light',
    cssVarsPerTheme: {
      light: {
        'cal-bg': paper,
        'cal-bg-subtle': mint,
        'cal-bg-emphasis': mint,
        'cal-text': ink,
        'cal-text-emphasis': ink,
        'cal-brand': teal,
        'cal-brand-emphasis': ink,
        'cal-brand-text': paper,
      },
    },
  });
}

export default function SiteInteractions({ markup }) {
  const container = useRef(null);

  useEffect(() => {
    const root = container.current;
    const controller = new AbortController();
    const { signal } = controller;
    connectNavigation(root, signal);
    connectFaq(root, signal);
    connectSlideshows(root, signal);
    connectMarquees(root);
    connectForms(root, signal);
    connectBookingCalendar(root);
    connectScrollEffects(root, signal);
    return () => controller.abort();
  }, []);

  return <div className="snapshot-page" ref={container} dangerouslySetInnerHTML={{ __html: markup }} />;
}
