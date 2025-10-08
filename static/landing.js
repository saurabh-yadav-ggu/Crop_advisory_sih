  // Feedback modal
  const openFeedback = document.getElementById('openFeedback');
  const feedbackModal = document.getElementById('feedbackModal');
  const feedbackForm = document.getElementById('feedbackForm');

  function openModal(modal) {
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
  }
  function closeModal(modal) {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
  }

  if (openFeedback && feedbackModal) {
    openFeedback.addEventListener('click', (e) => {
      e.preventDefault();
      openModal(feedbackModal);
    });
  }

  if (feedbackForm) {
    feedbackForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = {};
      new FormData(feedbackForm).forEach((v,k)=> data[k]=v);
      try {
        const all = JSON.parse(localStorage.getItem('feedback') || '[]');
        all.push({ ...data, ts: Date.now() });
        localStorage.setItem('feedback', JSON.stringify(all));
      } catch {}
      alert('Thank you for your feedback!');
      closeModal(feedbackModal);
      feedbackForm.reset();
    });
  }
document.addEventListener('DOMContentLoaded', () => {
  const profileBtn = document.getElementById('profileBtn');
  const profileMenu = document.getElementById('profileMenu');
  const openUserProfile = document.getElementById('openUserProfile');
  const openOfficerProfile = document.getElementById('openOfficerProfile');
  const userModal = document.getElementById('userModal');
  const officerModal = document.getElementById('officerModal');
  const greetingEl = document.querySelector('.actions .greeting');
  const languageSelect = document.getElementById('languageSelect');

  // Simple cookie helpers
  function getCookie(name) {
    const m = document.cookie.match(new RegExp('(?:^|; )' + name.replace(/([.$?*|{}()\[\]\\/+^])/g, '\\$1') + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : null;
  }

  function toggleMenu(force) {
    const willOpen = force !== undefined ? force : !profileMenu.classList.contains('open');
    profileMenu.classList.toggle('open', willOpen);
    profileBtn.setAttribute('aria-expanded', String(willOpen));
    profileMenu.setAttribute('aria-hidden', String(!willOpen));
  }

  function openModal(modal) {
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
  }

  function closeModal(modal) {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
  }

  // Profile dropdown interactions
  if (profileBtn && profileMenu) {
    profileBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMenu();
    });

    document.addEventListener('click', (e) => {
      if (!profileMenu.contains(e.target) && e.target !== profileBtn) {
        toggleMenu(false);
      }
    });
  }

  // Open modals from menu
  if (openUserProfile) {
    openUserProfile.addEventListener('click', () => {
      toggleMenu(false);
      openModal(userModal);
    });
  }
  if (openOfficerProfile) {
    openOfficerProfile.addEventListener('click', () => {
      toggleMenu(false);
      openModal(officerModal);
    });
  }

  // Close buttons and backdrop
  document.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', (e) => {
      const modal = e.target.closest('.modal') || el.closest('.modal');
      if (modal) closeModal(modal);
    });
  });

  // ESC to close active modal
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      [userModal, officerModal].forEach((m) => m && m.classList.contains('open') && closeModal(m));
    }
  });

  // Form helpers
  function serializeForm(form) {
    const data = {};
    new FormData(form).forEach((value, key) => { data[key] = value; });
    return data;
  }

  function setGreetingFromProfile(profile) {
    if (!greetingEl || !profile || !profile.full_name) return;
    const firstName = String(profile.full_name).split(' ')[0];
    greetingEl.textContent = `Welcome, ${firstName}`;
  }

  // Load saved profiles if present
  try {
    const savedUser = JSON.parse(localStorage.getItem('user_profile') || 'null');
    if (savedUser) setGreetingFromProfile(savedUser);
  } catch {}

  // Initialize language selector from cookie
  if (languageSelect) {
    const cookieLang = (getCookie('lang') || 'en').toLowerCase();
    if (['en','hi','pa'].includes(cookieLang)) {
      languageSelect.value = cookieLang;
    }
    languageSelect.addEventListener('change', async (e) => {
      const lang = e.target.value;
      try {
        const res = await fetch('/api/set_language', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lang })
        });
        // on success, keep user informed and optionally reload
        if (res.ok) {
          // Soft feedback
          console.log('Language set to', lang);
        } else {
          console.warn('Failed to set language');
        }
      } catch (err) {
        console.warn('Language change error', err);
      }
    });
  }

  // Handle submissions
  const userForm = document.getElementById('userForm');
  const officerForm = document.getElementById('officerForm');

  if (userForm) {
    userForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = serializeForm(userForm);
      try {
        localStorage.setItem('user_profile', JSON.stringify(data));
      } catch {}
      setGreetingFromProfile(data);
      alert('User profile saved.');
      closeModal(userModal);
    });
  }

  if (officerForm) {
    officerForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = serializeForm(officerForm);
      try {
        localStorage.setItem('officer_profile', JSON.stringify(data));
      } catch {}
      alert('Officer profile saved.');
      closeModal(officerModal);
    });
  }

  // Feedback mic (voice-to-text)
  const fbPrompt = document.querySelector('#feedbackModal .prompt');
  if (fbPrompt) {
    const micBtn = fbPrompt.querySelector('[data-mic]');
    const textarea = fbPrompt.querySelector('textarea');
    if (micBtn && textarea) {
      let recognition;
      let listening = false;
      try {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SpeechRecognition) {
          recognition = new SpeechRecognition();
          recognition.lang = 'en-US';
          recognition.interimResults = false;
          recognition.maxAlternatives = 1;
          recognition.onresult = (e) => {
            const text = e.results[0][0].transcript;
            textarea.value = (textarea.value ? textarea.value + ' ' : '') + text;
          };
          recognition.onend = () => {
            listening = false;
            micBtn.classList.remove('listening');
          };
        }
      } catch {}

      micBtn.addEventListener('click', () => {
        if (!recognition) {
          alert('Speech recognition is not supported in this browser.');
          return;
        }
        if (!listening) {
          listening = true;
          micBtn.classList.add('listening');
          recognition.start();
        } else {
          listening = false;
          micBtn.classList.remove('listening');
          recognition.stop();
        }
      });
    }
  }
});
