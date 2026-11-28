(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const bookingUrl = 'https://bookings.designmynight.com/book?source=partner&venue_id=614b0a6821d4117c1e631ed3';
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reducedMotion = motionPreference.matches;

  const heroVideo = $('heroVideo');
  const videoToggle = $('videoToggle');
  if (heroVideo && videoToggle) {
    let userRequestedPlay = false;
    const updateVideoControl = () => {
      const paused = heroVideo.paused;
      videoToggle.textContent = paused ? 'Play film' : 'Pause film';
      videoToggle.setAttribute('aria-label', paused ? 'Play background video' : 'Pause background video');
      videoToggle.setAttribute('aria-pressed', String(paused));
    };
    const respectMotionPreference = () => {
      if (motionPreference.matches) {
        userRequestedPlay = false;
        heroVideo.removeAttribute('autoplay');
        heroVideo.pause();
      }
      updateVideoControl();
    };
    heroVideo.addEventListener('play', () => {
      if (motionPreference.matches && !userRequestedPlay) heroVideo.pause();
      updateVideoControl();
    });
    heroVideo.addEventListener('pause', updateVideoControl);
    heroVideo.addEventListener('ended', updateVideoControl);
    videoToggle.addEventListener('click', () => {
      if (heroVideo.paused) {
        userRequestedPlay = true;
        const playing = heroVideo.play();
        if (playing?.catch) playing.catch(updateVideoControl);
      } else heroVideo.pause();
      updateVideoControl();
    });
    if (motionPreference.addEventListener) motionPreference.addEventListener('change', respectMotionPreference);
    else if (motionPreference.addListener) motionPreference.addListener(respectMotionPreference);
    respectMotionPreference();
  }

  function showDialog(dialog, focusTarget) {
    if (!dialog || dialog.open) return;
    dialog._returnFocus = document.activeElement;
    dialog.showModal();
    if (focusTarget) requestAnimationFrame(() => focusTarget.focus());
  }

  function wireDialog(dialog, closeButton) {
    if (!dialog) return;
    closeButton?.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => {
      if (dialog._returnFocus?.isConnected) dialog._returnFocus.focus({ preventScroll: true });
    });
  }

  const navDialog = $('navDialog');
  wireDialog(navDialog, $('navClose'));
  $('menuToggle')?.addEventListener('click', () => { showDialog(navDialog, $('navClose')); $('menuToggle').setAttribute('aria-expanded','true'); });
  navDialog?.addEventListener('close',()=> $('menuToggle')?.setAttribute('aria-expanded','false'));
  navDialog?.querySelectorAll('nav a').forEach(link=>{ const target=new URL(link.href); if(!target.hash && target.pathname===location.pathname) link.setAttribute('aria-current','page'); });
  navDialog?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => navDialog.close()));

  const header = document.querySelector('header');
  const updateHeader = () => header?.classList.toggle('is-scrolled', window.scrollY > 40);
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });

  const revealItems = document.querySelectorAll('.reveal');
  if (!reducedMotion && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    }), { threshold: 0.08 });
    revealItems.forEach((element) => observer.observe(element));
  } else revealItems.forEach((element) => element.classList.add('is-visible'));

  document.querySelectorAll('[data-menu-filter]').forEach((button) => button.addEventListener('click', () => {
    const category = button.dataset.menuFilter;
    document.querySelectorAll('[data-menu-filter]').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
    document.querySelectorAll('[data-menu-category]').forEach((item) => {
      item.hidden = category !== 'all' && !item.dataset.menuCategory.split(/\s+/).includes(category);
    });
  }));

  const galleryDialog = $('galleryDialog');
  const galleryImage = $('galleryImage');
  const galleryButtons = [...document.querySelectorAll('[data-gallery]')];
  const gallerySection = $('gallery');
  const galleryStrip = gallerySection?.querySelector('.gallery-strip');
  let galleryFrame = 0;
  function positionGallery() {
    galleryFrame = 0;
    if (!gallerySection || !galleryStrip || reducedMotion) return;
    const rect = gallerySection.getBoundingClientRect();
    const headingHeight = gallerySection.querySelector('.gallery-heading')?.offsetHeight || 0;
    const distance = Math.max(1, rect.height - headingHeight - window.innerHeight);
    const progress = Math.max(0, Math.min(1, -(rect.top + headingHeight) / distance));
    const travel = Math.max(0, galleryStrip.scrollWidth - gallerySection.clientWidth);
    galleryStrip.style.transform = `translate3d(${-progress * travel}px,0,0)`;
  }
  function scheduleGallery() { if (!galleryFrame) galleryFrame = requestAnimationFrame(positionGallery); }
  if (galleryStrip && !reducedMotion) {
    window.addEventListener('scroll', scheduleGallery, { passive: true });
    window.addEventListener('resize', scheduleGallery);
    galleryStrip.addEventListener('focusin', (event) => {
      const card = event.target.closest('[data-gallery]');
      if (!card) return;
      const rect = card.getBoundingClientRect();
      if (rect.left >= 0 && rect.right <= window.innerWidth) return;
      const travel = Math.max(1, galleryStrip.scrollWidth - gallerySection.clientWidth);
      const progress = Math.min(1, Math.max(0, card.offsetLeft / travel));
      const sectionTop = window.scrollY + gallerySection.getBoundingClientRect().top;
      window.scrollTo({ top: sectionTop + progress * (gallerySection.offsetHeight - window.innerHeight), behavior: 'auto' });
    });
    positionGallery();
  }
  let galleryIndex = 0;
  function renderGallery(index) {
    if (!galleryImage || !galleryButtons.length) return;
    galleryIndex = (index + galleryButtons.length) % galleryButtons.length;
    const button = galleryButtons[galleryIndex];
    const image = button.querySelector('img');
    const full = button.dataset.full || button.dataset.gallery;
    galleryImage.src = full && /\.(?:webp|png|jpe?g|avif)(?:\?.*)?$/i.test(full) ? full : image?.currentSrc || image?.src || '';
    galleryImage.alt = image?.alt || button.getAttribute('aria-label') || 'Adelina’s Bar & Kitchen';
    const caption = $('galleryCaption');
    if (caption) caption.textContent = galleryImage.alt;
  }
  wireDialog(galleryDialog, $('galleryClose'));
  galleryButtons.forEach((button, index) => button.addEventListener('click', () => {
    renderGallery(index);
    showDialog(galleryDialog, $('galleryClose'));
  }));
  $('galleryPrev')?.addEventListener('click', () => renderGallery(galleryIndex - 1));
  $('galleryNext')?.addEventListener('click', () => renderGallery(galleryIndex + 1));
  galleryDialog?.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); renderGallery(galleryIndex - 1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); renderGallery(galleryIndex + 1); }
  });

  function todayInLondon() {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    const part = (type) => parts.find((item) => item.type === type).value;
    return `${part('year')}-${part('month')}-${part('day')}`;
  }

  function statusFor(form, id) {
    let status = $(id);
    if (!status) {
      status = document.createElement('div');
      status.id = id;
      status.className = 'form-status';
      status.setAttribute('role', 'status');
      form.append(status);
    }
    return status;
  }

  const bookingForm = $('bookingForm');
  if (bookingForm) {
    const dateInput = bookingForm.elements.namedItem('date');
    if (dateInput) dateInput.min = todayInLondon();
    bookingForm.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!bookingForm.reportValidity()) return;
      const data = new FormData(bookingForm);
      const date = String(data.get('date') || '');
      const time = String(data.get('time') || '');
      const guests = Number(data.get('guests'));
      const status = statusFor(bookingForm, 'bookingStatus');
      status.replaceChildren();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < todayInLondon()) {
        status.textContent = 'Please choose today or a future date.';
        dateInput?.focus();
        return;
      }
      const day = new Date(`${date}T12:00:00Z`);
      if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== date) {
        status.textContent = 'Please choose a valid date.';
        return;
      }
      if (!Number.isInteger(guests) || guests < 1) {
        status.textContent = 'Please choose the number of guests.';
        return;
      }
      const match = /^(\d{2}):(\d{2})$/.exec(time);
      const minutes = match ? Number(match[1]) * 60 + Number(match[2]) : -1;
      const sunday = day.getUTCDay() === 0;
      const opening = sunday ? 12 * 60 : 17 * 60;
      const closing = sunday ? 21 * 60 + 30 : 22 * 60 + 30;
      if (!match || Number(match[1]) > 23 || Number(match[2]) > 59 || minutes < opening || minutes > closing) {
        status.textContent = sunday ? 'On Sundays, please choose a time between 12:00 pm and 9:30 pm.' : 'Monday–Saturday, please choose a time between 5:00 pm and 10:30 pm.';
        return;
      }
      const note = document.createElement('p');
      note.textContent = 'Continue to Adelina’s live booking service to check availability. Please select your date, time and party size there. No table has been reserved on this page.';
      const link = document.createElement('a');
      link.href = bookingUrl;
      link.className = 'button button-gold';
      link.textContent = 'Continue to live bookings';
      status.append(note, link);
      link.focus({ preventScroll: true });
    });
  }

  const eventForm = $('eventForm');
  eventForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!eventForm.reportValidity()) return;
    const data = new FormData(eventForm);
    const value = (key) => String(data.get(key) || '').trim();
    const body = [
      'Hello Adelina’s,', '', 'I would like to enquire about a celebration or private function.', '',
      `Name: ${value('name')}`, `Email: ${value('email')}`, `Occasion: ${value('event')}`,
      `Preferred date: ${value('date') || 'To be arranged'}`, `Guests: ${value('guests') || 'To be confirmed'}`, '', value('message'), '',
      'Please let me know about availability and the next steps.'
    ].join('\n');
    const subject = `Private function enquiry${value('event') ? ` — ${value('event').slice(0, 80)}` : ''}`;
    statusFor(eventForm, 'eventStatus').textContent = 'Open your email app to send your enquiry. This has not been sent yet.';
    window.location.href = `mailto:adelinasbarandkitchen@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });

  const chatDialog = $('chatDialog');
  const chatForm = $('chatForm');
  const chatInput = $('chatInput');
  const chatThread = $('chatThread');
  const chatSend = $('chatSend');
  let busy = false;
  let threadId;
  try {
    threadId = sessionStorage.getItem('adelinas.chat.thread');
    if (!/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(threadId || '')) {
      threadId = crypto.randomUUID();
      sessionStorage.setItem('adelinas.chat.thread', threadId);
    }
  } catch { threadId = crypto.randomUUID(); }

  wireDialog(chatDialog, $('chatClose'));
  const chatLaunchers = document.querySelectorAll('[data-chat-open]');
  chatLaunchers.forEach((button) => {
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', 'chatDialog');
    button.setAttribute('aria-expanded', 'false');
    button.addEventListener('click', () => {
      showDialog(chatDialog, chatInput);
      if (chatDialog) chatDialog._returnFocus = button;
      chatLaunchers.forEach((launcher) => launcher.setAttribute('aria-expanded', String(!!chatDialog?.open)));
    });
  });
  chatDialog?.addEventListener('close', () => chatLaunchers.forEach((button) => button.setAttribute('aria-expanded', 'false')));

  function chatBubble(content, who, pending = false) {
    const message = document.createElement('div');
    message.className = `chat-message chat-message--${who}${pending ? ' chat-pending' : ''}`;
    message.textContent = content;
    chatThread.append(message);
    chatThread.scrollTop = chatThread.scrollHeight;
    return message;
  }

  function addChatActions() {
    const actions = document.createElement('div');
    actions.className = 'chat-actions';
    const book = document.createElement('a');
    book.href = 'book.html';
    book.textContent = 'Book a table';
    const call = document.createElement('a');
    call.href = 'tel:01792475444';
    call.textContent = 'Call 01792 475444';
    actions.append(book, call);
    chatThread.append(actions);
    chatThread.scrollTop = chatThread.scrollHeight;
  }

  function safeReply(value) {
    if (typeof value !== 'string' || !value.trim()) return null;
    if (/furniture|inquiry form|نبي نتواصل مع الفريق/i.test(value)) return null;
    if (/(?:your|the)\s+(?:table|booking|reservation)\s+(?:is|has been)\s+(?:now\s+)?(?:confirmed|booked|reserved)|(?:I|we)(?:['’]ve|\s+have)\s+(?:booked|reserved|confirmed)|(?:booking|reservation)\s+confirmed|we\s+have\s+(?:a\s+)?table[^.!?]{0,50}available/i.test(value)) return null;
    // Prices are deliberately omitted from this presentation. Staff and current menus confirm them.
    if (/[£$€]\s*\d|\d[\d,.]*\s*(?:pounds?|GBP|dollars?|euros?)/i.test(value)) return null;
    return value.trim().slice(0, 2500);
  }

  function verifiedHandoff(question) {
    const facts = [];
    if (/buffet|sunday/i.test(question)) facts.push('We offer a Sunday buffet and open at noon on Sundays. Please call for current buffet serving times, choices and prices.');
    if (/park|accessib|wheelchair|step.free/i.test(question)) facts.push('Our team can confirm current parking and accessibility arrangements before your visit.');
    if (/allerg|nut.free|gluten|halal/i.test(question)) facts.push('Please discuss allergies and dietary requirements with the restaurant before ordering. We cannot guarantee suitability or an allergen-free meal in chat.');
    if (/book|reserv|table|availab/i.test(question)) facts.push('Use Book a Table for our official DesignMyNight reservation service. This chat cannot check live availability or confirm a reservation.');
    return (facts.length ? facts.join('\n\n') : 'This question needs confirmation from our restaurant team.') + '\n\nPlease call us on 01792 475444.';
  }

  async function askChat(question) {
    if (!chatThread || !question.trim() || busy) return;
    const message = question.trim().slice(0, 1000);
    busy = true;
    if (chatSend) chatSend.disabled = true;
    chatThread.setAttribute('aria-busy', 'true');
    chatBubble(message, 'user');
    const pending = chatBubble('Thinking…', 'assistant', true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch('https://getflann.com/api/site-chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ site: 'adelinas', message, thread: threadId }), signal: controller.signal
      });
      if (!response.ok) throw new Error('Chat is temporarily unavailable');
      const data = await response.json();
      const reply = data.ok && safeReply(data.reply);
      if (!reply) {
        pending.remove();
        chatBubble(verifiedHandoff(message), 'assistant');
        addChatActions();
        return;
      }
      pending.remove();
      chatBubble(reply, 'assistant');
      if (data.needsHuman || data.handoff || /book|reserv|availab|allerg|dietary|parking|buffet|celebrat|event/i.test(message)) addChatActions();
    } catch {
      pending.remove();
      chatBubble('Our AI assistant is temporarily unavailable. For bookings, please use the live booking service. For menu, allergy, celebration or other questions, our team can help on 01792 475444.', 'assistant');
      addChatActions();
    } finally {
      clearTimeout(timer);
      busy = false;
      if (chatSend) chatSend.disabled = false;
      chatThread.setAttribute('aria-busy', 'false');
      chatThread.scrollTop = chatThread.scrollHeight;
    }
  }

  chatForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!chatInput || busy || !chatInput.value.trim()) return;
    const question = chatInput.value;
    chatInput.value = '';
    askChat(question);
    chatInput.focus();
  });
  chatInput?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && chatInput.tagName === 'TEXTAREA') {
      event.preventDefault();
      chatForm?.requestSubmit();
    }
  });
  document.querySelectorAll('[data-chat-q]').forEach((button) => button.addEventListener('click', () => {
    if (busy) return;
    showDialog(chatDialog, chatInput);
    askChat(button.dataset.chatQ || button.textContent);
  }));
})();
