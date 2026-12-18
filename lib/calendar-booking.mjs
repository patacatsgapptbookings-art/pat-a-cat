import { parseFragment, serialize } from 'parse5';

function getBookingUrl(value) {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (url.username || url.password || !['https://cal.com', 'https://app.cal.com'].includes(url.origin)) return null;
    if (!/^\/[\w-]+\/[\w-]+\/?$/.test(url.pathname)) return null;

    const pathname = url.pathname.replace(/\/$/, '');
    const bookingUrl = new URL(pathname, 'https://cal.com');
    return { bookingUrl: bookingUrl.href, bookingPath: pathname.slice(1) };
  } catch {
    return null;
  }
}

function findContactForm(node) {
  if (node.tagName === 'form' && node.attrs.some(({ name, value }) =>
    name === 'class' && value.split(/\s+/).includes('framer-1ya83vf'))) return node;
  for (const child of node.childNodes ?? []) {
    const match = findContactForm(child);
    if (match) return match;
  }
  return null;
}

export function addAppointmentBooking(markup, scheduleUrl) {
  const document = parseFragment(markup);
  const form = findContactForm(document);
  if (!form) return markup;

  const schedule = getBookingUrl(scheduleUrl);
  if (!schedule) {
    form.attrs.push({ name: 'id', value: 'booking-form' });
    const [status] = parseFragment(
      '<p class="framer-text appointment-booking-message">Online booking is currently unavailable. Use this form to request a visit.</p>',
    ).childNodes;
    status.parentNode = form;
    form.childNodes.unshift(status);
    return serialize(document);
  }

  // The booking provider collects the details and confirms the chosen slot.
  const panel = parseFragment(
    '<section id="booking-form" class="appointment-booking" aria-labelledby="appointment-booking-title">'
    + '<h2 class="framer-text" id="appointment-booking-title">Choose a time slot</h2>'
    + '<a class="appointment-booking-link" target="_blank" rel="noopener noreferrer">Open Cal.com booking</a>'
    + '<div class="appointment-booking-calendar" role="region" aria-label="Booking calendar" tabindex="0"><div></div></div>'
    + '</section>',
  ).childNodes[0];
  const calendar = panel.childNodes.find((node) => node.tagName === 'div').childNodes[0];
  calendar.attrs.push({ name: 'data-booking-path', value: schedule.bookingPath });
  const link = panel.childNodes.find((node) => node.tagName === 'a');
  link.attrs.push({ name: 'href', value: schedule.bookingUrl });
  panel.parentNode = form.parentNode;
  const siblings = form.parentNode.childNodes;
  siblings[siblings.indexOf(form)] = panel;
  return serialize(document);
}
