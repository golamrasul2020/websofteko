/* ==========================================================================
   WORLD TECH CODEX: MAIN SCRIPT
   Vanilla ES6+. Each feature lives in its own init function on `App`
   so later phases can add modules without touching existing code.

   Modules:
     Phase 1 -> setCurrentYear(), initAOS()
     Phase 2 -> initNavbar()        sticky style, scroll-spy, mobile menu handling
     Phase 3 -> initCounters()      animated statistics
     Phase 4 -> initServiceModal()  fills the shared service-details modal
             -> initQuoteLinks()    remembers which plan/service was chosen
   Planned:
     Phase 6 -> initContactForm() (reads the remembered plan), initBackToTop()
   ========================================================================== */

(() => {
  'use strict';

  /* ---------- Tiny DOM helpers ---------- */
  const $  = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

  /* ---------- User preference: reduced motion ---------- */
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const App = {

    /** Entry point */
    init() {
      this.setCurrentYear();
      this.initAOS();
      this.initNavbar();
      this.initCounters();
      this.initServiceModal();
      this.initQuoteLinks();
      
      
      // Later phases register their modules here:
      this.initContactForm();
      this.initBackToTop();
    },

    /* ====================================================================
     * CONTACT FORM
     *  - Per-field validation (Bootstrap is-valid / is-invalid classes)
     *  - Custom messages read from data-msg-* attributes in the HTML
     *  - Honeypot spam trap
     *  - Subject pre-filled from the plan/service chosen earlier
     *  - Loading, success and error states
     *
     * BACKEND INTEGRATION
     * The endpoint is read from <form id="contactForm" data-endpoint="...">.
     * Empty = DEMO MODE (validates and shows success, but sends nothing).
     *
     *  A) Formspree (no server needed)
     *     1. Create a form at https://formspree.io and copy its URL.
     *     2. Set data-endpoint="https://formspree.io/f/yourFormId" in index.html.
     *     (sendMessage() already posts JSON with an Accept: application/json header.)
     *
     *  B) EmailJS (no server needed)
     *     1. Add the SDK to index.html:
     *        <script src="https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js"></script>
     *     2. In sendMessage(), replace the fetch() block with:
     *        await emailjs.send('SERVICE_ID', 'TEMPLATE_ID', payload, { publicKey: 'PUBLIC_KEY' });
     *
     *  C) Your own endpoint (e.g. PHP on your hosting)
     *     1. Set data-endpoint="/contact.php".
     *     2. It receives JSON:  $data = json_decode(file_get_contents('php://input'), true);
     *     3. Validate AGAIN on the server (client-side validation is only a convenience),
     *        send the mail, and answer with HTTP 200 on success or 4xx/5xx on failure.
     *     4. If the endpoint is on another domain, it must send CORS headers.
     * ==================================================================== */
    initContactForm() {
      const form = document.getElementById('contactForm');
      if (!form) return;

      /* ---- Config ---- */
      const STORAGE_KEY = 'wtc:selectedPlan';
      const REQUEST_TIMEOUT_MS = 15000;
      const DEMO_DELAY_MS = 900;
      const FALLBACK_EMAIL = 'worldtechcodex@gmail.com';
      const PRICING_PLANS = ['Simple', 'Most Popular', 'Standard'];
      const SUBJECT_OVERRIDES = {
        'Join the Team': 'Application: Join the Team',
        'Portfolio Request': 'Portfolio request',
        'Project Application': 'Project application'
      };

      /* ---- Elements ---- */
      const status = document.getElementById('contactStatus');
      const submitBtn = document.getElementById('contactSubmit');
      const submitLabel = submitBtn.querySelector('.contact-submit__label');
      const spinner = submitBtn.querySelector('.contact-submit__spinner');
      const defaultLabel = submitLabel.textContent;
      const honeypot = form.elements['company_website'];
      const subjectField = form.elements['subject'];
      const subjectHint = document.getElementById('cf-subject-hint');
      const fields = Array.from(form.querySelectorAll('input.form-control, textarea.form-control'));

      let isSending = false;

      /* ---- Validation ---- */
      const getMessage = (field) => {
        const value = field.value.trim();
        const { msgRequired, msgShort, msgInvalid } = field.dataset;

        if (field.required && value === '') return msgRequired || 'This field is required.';
        if (value === '') return ''; // optional and empty: fine
        if (field.minLength > 0 && value.length < field.minLength) {
          return msgShort || `Please enter at least ${field.minLength} characters.`;
        }
        if (field.validity.typeMismatch || field.validity.patternMismatch) {
          return msgInvalid || 'Please check this value.';
        }
        return '';
      };

      const clearFieldState = (field) => {
        field.classList.remove('is-valid', 'is-invalid');
        field.removeAttribute('aria-invalid');
        field.setCustomValidity('');
        const feedback = field.parentElement.querySelector('.invalid-feedback');
        if (feedback) feedback.textContent = '';
      };

      /** Validates one field, updates its UI, returns true when valid. */
      const validateField = (field) => {
        field.setCustomValidity('');              // reset so native checks run fresh
        const message = getMessage(field);
        field.setCustomValidity(message);         // keep native validity in sync

        const feedback = field.parentElement.querySelector('.invalid-feedback');
        if (feedback) feedback.textContent = message;

        field.classList.toggle('is-invalid', message !== '');
        field.classList.toggle('is-valid', message === '' && field.value.trim() !== '');
        field.setAttribute('aria-invalid', message !== '' ? 'true' : 'false');
        return message === '';
      };

      fields.forEach((field) => {
        // On leaving a field: validate it if it has content or was already flagged.
        field.addEventListener('blur', () => {
          if (field.value.trim() !== '' || field.classList.contains('is-invalid')) {
            validateField(field);
          }
        });
        // While typing: only re-validate fields that already show a state.
        field.addEventListener('input', () => {
          if (field.classList.contains('is-invalid') || field.classList.contains('is-valid')) {
            validateField(field);
          }
        });
      });

      /* ---- Status panel ---- */
      const clearStatus = () => { status.textContent = ''; };

      const showStatus = (type, message) => {
        clearStatus();
        const box = document.createElement('div');
        box.className = `contact-alert contact-alert--${type}`;

        const icon = document.createElement('i');
        icon.className = `bi ${type === 'success' ? 'bi-check-circle-fill' : 'bi-exclamation-triangle-fill'}`;
        icon.setAttribute('aria-hidden', 'true');

        const text = document.createElement('span');
        text.textContent = message; // textContent: never parse as HTML

        box.append(icon, text);
        status.append(box);

        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        status.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
      };

      const setLoading = (loading) => {
        isSending = loading;
        submitBtn.setAttribute('aria-disabled', String(loading));
        form.setAttribute('aria-busy', String(loading));
        spinner.hidden = !loading;
        submitLabel.textContent = loading ? 'Sending…' : defaultLabel;
      };

      /* ---- Subject pre-fill from the selected plan / service ---- */
      const buildSubject = (plan) => {
        if (SUBJECT_OVERRIDES[plan]) return SUBJECT_OVERRIDES[plan];
        if (PRICING_PLANS.includes(plan)) return `Quote request: ${plan} plan`;
        return `Quote request: ${plan}`;
      };

      const prefillSubject = (plan) => {
        if (!plan || !subjectField) return;
        const isEmpty = subjectField.value.trim() === '';
        const wasAutofilled = subjectField.dataset.autofilled === 'true';
        if (!isEmpty && !wasAutofilled) return; // never overwrite the visitor's own text

        subjectField.value = buildSubject(plan);
        subjectField.dataset.autofilled = 'true';
        clearFieldState(subjectField);
        if (subjectHint) subjectHint.hidden = false;
      };

      if (subjectField) {
        subjectField.addEventListener('input', () => {
          subjectField.dataset.autofilled = 'false';
          if (subjectHint) subjectHint.hidden = true;
        });
      }

      // A quote link was clicked (dispatched by initQuoteLinks)
      document.addEventListener('wtc:plan-selected', (event) => {
        prefillSubject(event.detail && event.detail.plan);
      });

      // A plan was chosen earlier in this session (e.g. before a reload)
      try {
        prefillSubject(sessionStorage.getItem(STORAGE_KEY) || document.body.dataset.selectedPlan);
      } catch (error) {
        /* sessionStorage can be blocked; the pre-fill is only a convenience */
      }

      /* ---- Sending ---- */
      const sendMessage = async (payload) => {
        const endpoint = (form.dataset.endpoint || '').trim();

        // DEMO MODE: no endpoint configured, so nothing leaves the browser.
        if (!endpoint) {
          console.warn('[WTC] Contact form is in DEMO MODE: nothing was sent. ' +
            'Set data-endpoint on #contactForm to go live.', payload);
          await new Promise((resolve) => setTimeout(resolve, DEMO_DELAY_MS));
          return;
        }

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
        try {
          const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: controller.signal
          });
          if (!response.ok) throw new Error(`Request failed (${response.status})`);
        } finally {
          clearTimeout(timer);
        }
      };

      const resetForm = () => {
        form.reset();
        fields.forEach(clearFieldState);
        if (subjectField) subjectField.dataset.autofilled = 'false';
        if (subjectHint) subjectHint.hidden = true;
        // The plan has been "used": stop pre-filling future forms with it.
        try { sessionStorage.removeItem(STORAGE_KEY); } catch (error) { /* ignore */ }
        delete document.body.dataset.selectedPlan;
      };

      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (isSending) return;
        clearStatus();

        // Honeypot filled = almost certainly a bot. Pretend success, send nothing.
        if (honeypot && honeypot.value !== '') {
          showStatus('success', 'Thank you! Your message has been sent.');
          resetForm();
          return;
        }

        const invalidFields = fields.filter((field) => !validateField(field));
        if (invalidFields.length > 0) {
          invalidFields[0].focus();
          showStatus('error', 'Please correct the highlighted fields and try again.');
          return;
        }

        const payload = {
          name: form.elements['name'].value.trim(),
          email: form.elements['email'].value.trim(),
          phone: form.elements['phone'].value.trim(),
          subject: subjectField.value.trim(),
          message: form.elements['message'].value.trim(),
          plan: document.body.dataset.selectedPlan || '',
          page: window.location.href,
          sentAt: new Date().toISOString()
        };

        setLoading(true);
        try {
          await sendMessage(payload);
          resetForm();
          showStatus('success', 'Thank you! Your message has been sent. We will get back to you soon.');
        } catch (error) {
          console.error('[WTC] Contact form error:', error);
          showStatus('error',
            `Sorry, we could not send your message right now. Please try again, or email us at ${FALLBACK_EMAIL}.`);
        } finally {
          setLoading(false);
        }
      });
    },

    /* ====================================================================
     * BACK TO TOP
     * Shows the button after SHOW_AFTER px of scrolling (rAF-throttled,
     * passive listener) and scrolls smoothly unless reduced motion is on.
     * ==================================================================== */
    initBackToTop() {
      const button = document.getElementById('backToTop');
      if (!button) return;

      const SHOW_AFTER = 600;
      let ticking = false;

      const update = () => {
        button.classList.toggle('is-visible', window.scrollY > SHOW_AFTER);
        ticking = false;
      };

      window.addEventListener('scroll', () => {
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(update);
        }
      }, { passive: true });

      button.addEventListener('click', () => {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
        // The button hides itself at the top, so hand keyboard focus to the brand link.
        const brand = document.querySelector('#site-header .wtc-brand');
        if (brand) brand.focus({ preventScroll: true });
      });

      update(); // correct state on load (e.g. after a refresh mid-page)
    },
    
    /** Writes the current year into every [data-current-year] element */
    setCurrentYear() {
      const year = new Date().getFullYear();
      $$('[data-current-year]').forEach(el => { el.textContent = year; });
    },

    /** Scroll-reveal animations (AOS). Disabled for reduced-motion users. */
    initAOS() {
      if (typeof window.AOS === 'undefined') {
        // CDN failed: flag it so CSS un-hides every [data-aos] element
        document.documentElement.classList.add('aos-failed');
        return;
      }
      window.AOS.init({
        duration: 700,
        easing: 'ease-out-cubic',
        once: true,          // animate only the first time
        offset: 60,
        disable: prefersReducedMotion
      });
    },

    /**
     * Navbar behaviour:
     *  1. Adds .is-scrolled to the header after the user scrolls
     *  2. Adds .is-menu-open while the mobile menu is expanded
     *  3. Closes the mobile menu on link click, outside click or Esc
     *  4. Scroll-spy: highlights the link of the section in view
     */
    initNavbar() {
      const header = $('#site-header');
      if (!header) return;

      const menu    = $('#mainNav', header);
      const toggler = $('.navbar-toggler', header);
      const desktopQuery = window.matchMedia('(min-width: 992px)');
      const SCROLL_THRESHOLD = 16;

      /* ---- 1. Sticky style on scroll (throttled with rAF) ---- */
      let ticking = false;
      const updateScrolled = () => {
        header.classList.toggle('is-scrolled', window.scrollY > SCROLL_THRESHOLD);
        ticking = false;
      };
      window.addEventListener('scroll', () => {
        if (!ticking) {
          window.requestAnimationFrame(updateScrolled);
          ticking = true;
        }
      }, { passive: true });
      updateScrolled();   // correct state if the page loads already scrolled

      /* ---- 2 & 3. Mobile menu handling ---- */
      if (menu) {
        const getCollapse = () =>
          window.bootstrap ? window.bootstrap.Collapse.getOrCreateInstance(menu, { toggle: false }) : null;

        const closeMenu = () => {
          if (menu.classList.contains('show')) getCollapse()?.hide();
        };

        // Frosted background while open (so links stay readable over the hero)
        menu.addEventListener('show.bs.collapse',   () => header.classList.add('is-menu-open'));
        menu.addEventListener('hidden.bs.collapse', () => header.classList.remove('is-menu-open'));

        // Close after choosing a destination. Dropdown toggles are excluded.
        $$('a[href^="#"]:not([data-bs-toggle])', header).forEach(link => {
          link.addEventListener('click', closeMenu);
        });

        // Click outside the header
        document.addEventListener('click', (event) => {
          if (!header.contains(event.target)) closeMenu();
        });

        // Escape key returns focus to the hamburger
        document.addEventListener('keydown', (event) => {
          if (event.key === 'Escape' && menu.classList.contains('show')) {
            closeMenu();
            toggler?.focus();
          }
        });

        // Resizing up to desktop while the menu is open: reset state
        desktopQuery.addEventListener('change', (event) => {
          if (event.matches) {
            menu.classList.remove('show');
            header.classList.remove('is-menu-open');
            toggler?.setAttribute('aria-expanded', 'false');
          }
        });
      }

      /* ---- 4. Scroll-spy with IntersectionObserver ---- */
      if (!('IntersectionObserver' in window)) return;

      const links = $$('.wtc-navbar .nav-link[href^="#"]', header);
      const sectionToLink = new Map();

      links.forEach(link => {
        const section = document.getElementById(link.getAttribute('href').slice(1));
        if (section) sectionToLink.set(section, link);
      });

      const setActive = (activeLink) => {
        links.forEach(link => {
          const isActive = link === activeLink;
          link.classList.toggle('active', isActive);
          if (isActive) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        });
      };

      // A thin band across the middle of the viewport decides the "current" section
      const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) setActive(sectionToLink.get(entry.target));
        });
      }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });

      sectionToLink.forEach((_, section) => observer.observe(section));
    },

    /**
     * Animated statistics counters.
     *
     * Markup contract (all attributes on the element holding the number):
     *   data-counter                   marks the element
     *   data-counter-target="10"       number to count up to (required)
     *   data-counter-prefix="2–"       static text before the number (optional)
     *   data-counter-suffix="%"        static text after the number  (optional)
     *   data-counter-duration="1800"   animation length in ms        (optional)
     *
     * The final value is already written in the HTML, so with no JavaScript,
     * reduced motion or no IntersectionObserver, visitors still see correct numbers.
     * Each counter runs once, when it becomes visible.
     */
    initCounters() {
      const counters = $$('[data-counter]');
      if (!counters.length) return;
      if (prefersReducedMotion || !('IntersectionObserver' in window)) return;

      const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

      /** Writes "<prefix><value><suffix>" into the element */
      const render = (el, value) => {
        const { counterPrefix = '', counterSuffix = '' } = el.dataset;
        el.textContent = `${counterPrefix}${value}${counterSuffix}`;
      };

      /** Counts from 0 to the element's target */
      const animate = (el) => {
        const target = Number(el.dataset.counterTarget);
        if (Number.isNaN(target)) return;                    // bad markup: keep the static text

        const duration = Number(el.dataset.counterDuration) || 1800;
        const startTime = performance.now();

        const step = (now) => {
          const progress = Math.min((now - startTime) / duration, 1);
          render(el, Math.round(target * easeOutCubic(progress)));
          if (progress < 1) window.requestAnimationFrame(step);
        };
        window.requestAnimationFrame(step);
      };

      // Reset to 0 only now that we know the animation will run
      counters.forEach(el => {
        if (!Number.isNaN(Number(el.dataset.counterTarget))) render(el, 0);
      });

      const observer = new IntersectionObserver((entries, obs) => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          animate(entry.target);
          obs.unobserve(entry.target);                       // run once
        });
      }, { threshold: 0.6 });

      counters.forEach(el => observer.observe(el));
    },

    /**
     * Service details modal (one shared Bootstrap modal).
     *
     * When a "Details" button opens #serviceModal, Bootstrap passes that button as
     * event.relatedTarget. We then read from its card (.service-card):
     *   - title  -> .service-card__title text
     *   - icon   -> data-service-icon on the card
     *   - body   -> <template class="service-details"> inside the card
     *
     * Links inside the modal ([data-modal-link]) close the modal first and scroll
     * to their target afterwards, so the page never jumps while the modal's
     * scroll-lock is still active.
     */
    initServiceModal() {
      const modalEl = $('#serviceModal');
      if (!modalEl || !window.bootstrap) return;

      const titleEl = $('#serviceModalTitle', modalEl);
      const iconEl  = $('#serviceModalIcon', modalEl);
      const bodyEl  = $('#serviceModalBody', modalEl);
      const quoteEl = $('[data-quote-plan]', modalEl);
      const modal   = window.bootstrap.Modal.getOrCreateInstance(modalEl);

      let pendingTarget = null;     // hash to scroll to once the modal has fully closed

      /* Fill the modal from the clicked card */
      modalEl.addEventListener('show.bs.modal', (event) => {
        const card = event.relatedTarget?.closest('.service-card');
        if (!card) return;

        const title    = $('.service-card__title', card).textContent.trim();
        const template = $('template.service-details', card);

        titleEl.textContent = title;
        iconEl.className = `bi ${card.dataset.serviceIcon || 'bi-grid-1x2'}`;
        bodyEl.replaceChildren(...(template ? [template.content.cloneNode(true)] : []));
        if (quoteEl) quoteEl.dataset.quotePlan = title;   // picked up by initQuoteLinks()
      });

      /* Footer links: close first, scroll afterwards */
      $$('[data-modal-link]', modalEl).forEach(link => {
        link.addEventListener('click', (event) => {
          event.preventDefault();
          pendingTarget = link.getAttribute('href');
          modal.hide();
        });
      });

      modalEl.addEventListener('hidden.bs.modal', () => {
        if (!pendingTarget) return;
        const target = $(pendingTarget);
        const hash = pendingTarget;
        pendingTarget = null;
        if (!target) return;

        target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
        history.pushState(null, '', hash);
      });
    },

    /**
     * Remembers which plan or service the visitor asked a quote for.
     * Any element with data-quote-plan="Plan name" is tracked on click.
     *
     * Stored in three places so Phase 6 (contact form) can use whichever is convenient:
     *   document.body.dataset.selectedPlan
     *   sessionStorage 'wtc:selectedPlan'
     *   a 'wtc:plan-selected' CustomEvent on document  (detail: { plan })
     */
    initQuoteLinks() {
      document.addEventListener('click', (event) => {
        const trigger = event.target.closest('[data-quote-plan]');
        const plan = trigger?.dataset.quotePlan;
        if (!plan) return;

        document.body.dataset.selectedPlan = plan;
        try { sessionStorage.setItem('wtc:selectedPlan', plan); } catch (_) { /* storage blocked: ignore */ }
        document.dispatchEvent(new CustomEvent('wtc:plan-selected', { detail: { plan } }));
      });
    }
  };

  const f = document.getElementById('site-footer');
console.log('Footer parent:', f.parentElement.tagName, f.parentElement.className);
console.log('Footer count:', document.querySelectorAll('footer').length);

  /* Scripts are deferred, but wait for DOM readiness for safety */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => App.init());
  } else {
    App.init();
  }
  

  /* Expose helpers for later modules in this same file */
  window.WTC = { $, $$, prefersReducedMotion };
})();

