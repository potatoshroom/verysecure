(() => {
  'use strict';

  const SCORE_LABELS = [
    '0 / 4 · Very weak',
    '1 / 4 · Weak',
    '2 / 4 · Fair',
    '3 / 4 · Strong',
    '4 / 4 · Very strong',
  ];

  const STATUS_IDLE = 'READY';
  const STATUS_UPLOADING = 'UPLOADING · EXFILTRATING';
  const STATUS_DONE = 'DONE · 0 BYTES SENT';

  const DIALOG_EMAIL_PRESENT = "And your email. That's not a breach alert. That's a login.";
  const DIALOG_EMAIL_ABSENT = "At least you kept your email. Small mercies.";
  const RELIEF_NO_EMAIL = 'Relax. Nothing was uploaded.';
  const RELIEF_WITH_EMAIL = 'Relax. Nothing was uploaded, not even your email.';

  const passwordInput = document.getElementById('password-input');
  const emailInput = document.getElementById('email-input');
  const toggleBtn = document.getElementById('toggle-visibility');
  const emptyHint = document.getElementById('empty-hint');
  const checkBtn = document.getElementById('check-btn');
  const statusText = document.getElementById('status-text');

  const resultsBlock = document.getElementById('results-block');
  const meterBlock = document.getElementById('meter-block');
  const meterSummary = document.getElementById('meter-summary');
  const meterSegments = Array.from(document.querySelectorAll('.meter-segment'));
  const crackOnline = document.getElementById('crack-online');
  const crackOffline = document.getElementById('crack-offline');
  const findingsContent = document.getElementById('findings-content');

  const terminalPanel = document.getElementById('terminal-panel');
  const terminalLog = document.getElementById('terminal-log');

  const roastDialog = document.getElementById('roast-dialog');
  const roastHeading = document.getElementById('roast-heading');
  const dialogEmailLine = document.getElementById('dialog-email-line');
  const dialogReliefTitle = document.getElementById('dialog-relief-title');
  const dialogAdvice = document.getElementById('dialog-advice');
  const dialogResetBtn = document.getElementById('dialog-reset-btn');
  const dialogCloseBtn = document.getElementById('dialog-close-btn');

  let phase = 'idle';
  let timers = [];
  let activeCursor = null;
  let isResetting = false;

  function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function clearAllTimers() {
    for (let i = 0; i < timers.length; i += 1) {
      window.clearTimeout(timers[i]);
    }
    timers = [];
  }

  function schedule(fn, delayMs) {
    const id = window.setTimeout(fn, delayMs);
    timers.push(id);
    return id;
  }

  function utf8ByteLength(value) {
    if (typeof TextEncoder === 'function') {
      return new TextEncoder().encode(value).length;
    }
    return value.length;
  }

  function maskPassword(password) {
    const chars = Array.from(password);
    const len = chars.length;

    if (len >= 6) {
      return chars.slice(0, 2).join('') + '*'.repeat(len - 3) + chars[len - 1];
    }
    if (len === 5) {
      return chars[0] + '***' + chars[4];
    }
    if (len === 4) {
      return chars[0] + '**' + chars[3];
    }
    if (len === 3) {
      return chars[0] + '**';
    }
    if (len === 2) {
      return chars[0] + '*';
    }
    if (len === 1) {
      return '*';
    }
    return '';
  }

  function maskEmail(trimmedEmail) {
    const firstAt = trimmedEmail.indexOf('@');
    const lastAt = trimmedEmail.lastIndexOf('@');

    if (firstAt > 0 && firstAt === lastAt && firstAt < trimmedEmail.length - 1) {
      const localPart = trimmedEmail.slice(0, firstAt);
      const domainPart = trimmedEmail.slice(firstAt + 1);
      const localChars = Array.from(localPart);
      const maskedLocal =
        (localChars.length <= 2 ? localChars[0] : localChars.slice(0, 2).join('')) + '***';

      const domainChars = Array.from(domainPart);
      const lastDot = domainPart.lastIndexOf('.');
      const maskedDomain =
        lastDot > 0
          ? domainChars[0] + '***' + domainPart.slice(lastDot)
          : domainChars[0] + '***';

      return maskedLocal + '@' + maskedDomain;
    }

    return Array.from(trimmedEmail).slice(0, 2).join('') + '***';
  }

  function clearElement(el) {
    while (el.firstChild) {
      el.removeChild(el.firstChild);
    }
  }

  function setMeterSegments(filledCount, scoreAttr) {
    meterBlock.dataset.score = scoreAttr;
    for (let i = 0; i < meterSegments.length; i += 1) {
      if (i < filledCount) {
        meterSegments[i].classList.add('is-filled');
      } else {
        meterSegments[i].classList.remove('is-filled');
      }
    }
  }

  function renderFindings(feedback) {
    clearElement(findingsContent);

    const warning = feedback && typeof feedback.warning === 'string' ? feedback.warning.trim() : '';
    const suggestions =
      feedback && Array.isArray(feedback.suggestions) ? feedback.suggestions : [];

    if (!warning && suggestions.length === 0) {
      const cleanLine = document.createElement('p');
      cleanLine.className = 'finding-line';
      cleanLine.textContent = 'No common dictionary patterns or predictable sequences detected.';
      findingsContent.appendChild(cleanLine);
      return;
    }

    let lineCount = 0;

    if (warning) {
      const warnLine = document.createElement('p');
      warnLine.className = 'finding-line';

      const prefix = document.createElement('span');
      prefix.className = 'finding-warning-prefix';
      prefix.textContent = 'Risk flag: ';

      warnLine.appendChild(prefix);
      warnLine.appendChild(document.createTextNode(warning));
      findingsContent.appendChild(warnLine);
      lineCount += 1;
    }

    for (let i = 0; i < suggestions.length && lineCount < 2; i += 1) {
      const suggestionText = typeof suggestions[i] === 'string' ? suggestions[i].trim() : '';
      if (!suggestionText) {
        continue;
      }
      const line = document.createElement('p');
      line.className = 'finding-line';
      line.textContent = suggestionText;
      findingsContent.appendChild(line);
      lineCount += 1;
    }
  }

  function renderResults(password) {
    resultsBlock.hidden = false;

    if (typeof window.zxcvbn !== 'function') {
      setMeterSegments(0, 'empty');
      meterSummary.textContent = 'Engine unavailable';
      crackOnline.textContent = '—';
      crackOffline.textContent = '—';
      clearElement(findingsContent);
      return;
    }

    const result = window.zxcvbn(password);
    const score = typeof result.score === 'number' ? Math.max(0, Math.min(4, result.score)) : 0;
    const onlineTime =
      (result.crack_times_display && result.crack_times_display.online_throttling_100_per_hour) || '—';
    const offlineTime =
      (result.crack_times_display && result.crack_times_display.offline_fast_hashing_1e10_per_second) || '—';

    setMeterSegments(score + 1, String(score));
    meterSummary.textContent = SCORE_LABELS[score];
    crackOnline.textContent = onlineTime;
    crackOffline.textContent = offlineTime;
    renderFindings(result.feedback);
  }

  function toggleVisibility() {
    if (phase !== 'idle') {
      return;
    }
    const isMasked = passwordInput.type === 'password';
    if (isMasked) {
      passwordInput.type = 'text';
      passwordInput.classList.add('is-revealed');
      toggleBtn.textContent = 'Hide';
      toggleBtn.setAttribute('aria-pressed', 'true');
      toggleBtn.setAttribute('aria-label', 'Hide password');
    } else {
      passwordInput.type = 'password';
      passwordInput.classList.remove('is-revealed');
      toggleBtn.textContent = 'Show';
      toggleBtn.setAttribute('aria-pressed', 'false');
      toggleBtn.setAttribute('aria-label', 'Show password');
    }
  }

  function appendLogLine(spec, withCursor) {
    if (activeCursor && activeCursor.parentNode) {
      activeCursor.parentNode.removeChild(activeCursor);
      activeCursor = null;
    }

    const li = document.createElement('li');
    li.className = spec.isAlert ? 'telemetry-line log-line-alert' : 'telemetry-line';

    const tsSpan = document.createElement('span');
    tsSpan.className = 'log-ts';
    tsSpan.textContent = spec.ts;
    li.appendChild(tsSpan);

    for (let i = 0; i < spec.parts.length; i += 1) {
      const part = spec.parts[i];
      if (part.type === 'text') {
        li.appendChild(document.createTextNode(part.value));
      } else {
        const span = document.createElement('span');
        span.className = part.className;
        span.textContent = part.value;
        li.appendChild(span);
      }
    }

    if (withCursor) {
      const cursor = document.createElement('span');
      cursor.className = 'terminal-cursor';
      cursor.setAttribute('aria-hidden', 'true');
      li.appendChild(cursor);
      activeCursor = cursor;
    }

    terminalLog.appendChild(li);
    terminalLog.scrollTop = terminalLog.scrollHeight;
  }

  function buildLogSteps(maskedPw, maskedEmail, hasEmail, byteCount) {
    const steps = [
      {
        delay: 0,
        ts: '[00.0s]',
        parts: [{ type: 'text', value: 'Starting VerySecure analysis engine v4.2.1...' }],
      },
      {
        delay: 850,
        ts: '[00.9s]',
        parts: [
          { type: 'text', value: 'Establishing TLS 1.3 tunnel to ingest-04.verysecure.invalid... ' },
          { type: 'span', className: 'log-tag-ok', value: '[OK]' },
        ],
      },
      {
        delay: 1900,
        ts: '[01.9s]',
        parts: [
          { type: 'text', value: 'Packaging raw credential payload (unencrypted, for accuracy)... ' },
          { type: 'span', className: 'log-tag-ok', value: '[OK]' },
        ],
      },
      {
        delay: 3100,
        ts: '[03.1s]',
        parts: [
          {
            type: 'text',
            value: 'Transmitting credential to external analysis cluster (' + byteCount + ' bytes)... ',
          },
          { type: 'span', className: 'log-tag-sent', value: '[SENT]' },
        ],
      },
      {
        delay: 4350,
        ts: '[04.4s]',
        parts: [
          { type: 'text', value: 'Computing SHA-1 and NTLM hashes for breach deduplication... ' },
          { type: 'span', className: 'log-tag-sent', value: '[MATCH: 0]' },
        ],
      },
      hasEmail
        ? {
            delay: 5700,
            ts: '[05.7s]',
            isAlert: true,
            crackUi: true,
            parts: [
              { type: 'span', className: 'log-secret-token', value: maskedEmail },
              { type: 'text', value: ' : ' },
              { type: 'span', className: 'log-secret-token', value: maskedPw },
              { type: 'text', value: ' → appended to combo-2026.txt (line 14,344,392)' },
            ],
          }
        : {
            delay: 5700,
            ts: '[05.7s]',
            isAlert: true,
            crackUi: true,
            parts: [
              { type: 'span', className: 'log-secret-token', value: maskedPw },
              { type: 'text', value: ' → appended to leaked-2026.txt (line 14,344,392)' },
            ],
          },
    ];

    if (hasEmail) {
      steps.push({
        delay: 6300,
        ts: '[06.3s]',
        parts: [
          { type: 'text', value: 'Enrolling ' },
          { type: 'span', className: 'log-secret-token', value: maskedEmail },
          { type: 'text', value: ' in BreachWatch™ and 3 partner marketing lists... ' },
          { type: 'span', className: 'log-tag-ok', value: '[OK]' },
        ],
      });
    }

    steps.push({
      delay: 7000,
      ts: '[07.0s]',
      isFinalLine: true,
      parts: [
        { type: 'text', value: 'Syncing updated wordlist to 18 partner brokers... ' },
        { type: 'span', className: 'log-tag-ok', value: '[COMPLETE]' },
      ],
    });

    return steps;
  }

  function openRoastDialog(hasEmail) {
    phase = 'done';
    document.body.dataset.phase = 'done';
    statusText.textContent = STATUS_DONE;
    checkBtn.textContent = 'Reset and try another';
    checkBtn.disabled = false;

    dialogEmailLine.textContent = hasEmail ? DIALOG_EMAIL_PRESENT : DIALOG_EMAIL_ABSENT;
    dialogReliefTitle.textContent = hasEmail ? RELIEF_WITH_EMAIL : RELIEF_NO_EMAIL;
    dialogAdvice.open = false;

    if (!roastDialog.open) {
      roastDialog.showModal();
    }
    roastHeading.focus();
  }

  function startCheck() {
    if (phase === 'done') {
      resetAll();
      return;
    }
    if (phase !== 'idle') {
      return;
    }

    const rawPassword = passwordInput.value;
    if (rawPassword.length === 0) {
      emptyHint.hidden = false;
      passwordInput.focus();
      return;
    }

    emptyHint.hidden = true;
    const trimmedEmail = emailInput.value.trim();
    const hasEmail = trimmedEmail.length > 0;
    const byteCount = utf8ByteLength(rawPassword) + (hasEmail ? utf8ByteLength(trimmedEmail) : 0);
    const maskedPw = maskPassword(rawPassword);
    const maskedEmail = hasEmail ? maskEmail(trimmedEmail) : '';

    renderResults(rawPassword);

    phase = 'uploading';
    document.body.dataset.phase = 'uploading';
    document.body.classList.remove('is-cracked');

    passwordInput.disabled = true;
    emailInput.disabled = true;
    toggleBtn.disabled = true;
    checkBtn.disabled = true;
    checkBtn.textContent = 'Checking…';
    statusText.textContent = STATUS_UPLOADING;

    clearElement(terminalLog);
    activeCursor = null;
    terminalPanel.hidden = false;

    const steps = buildLogSteps(maskedPw, maskedEmail, hasEmail, byteCount);
    const reduced = prefersReducedMotion();

    if (reduced) {
      terminalLog.setAttribute('aria-live', 'off');
      for (let i = 0; i < steps.length; i += 1) {
        appendLogLine(steps[i], false);
      }
      document.body.classList.add('is-cracked');
      openRoastDialog(hasEmail);
      return;
    }

    terminalLog.setAttribute('aria-live', 'polite');
    for (let i = 0; i < steps.length; i += 1) {
      const step = steps[i];
      schedule(() => {
        appendLogLine(step, !step.isFinalLine);
        if (step.crackUi) {
          document.body.classList.add('is-cracked');
        }
      }, step.delay);
    }

    schedule(() => {
      openRoastDialog(hasEmail);
    }, 7900);
  }

  function resetAll() {
    isResetting = true;
    clearAllTimers();
    activeCursor = null;

    if (roastDialog.open) {
      roastDialog.close();
    }

    passwordInput.value = '';
    passwordInput.type = 'password';
    passwordInput.classList.remove('is-revealed');
    passwordInput.disabled = false;

    toggleBtn.textContent = 'Show';
    toggleBtn.setAttribute('aria-pressed', 'false');
    toggleBtn.setAttribute('aria-label', 'Show password');
    toggleBtn.disabled = false;

    emailInput.value = '';
    emailInput.disabled = false;
    emptyHint.hidden = true;

    resultsBlock.hidden = true;
    setMeterSegments(0, 'empty');
    meterSummary.textContent = '';
    crackOnline.textContent = '—';
    crackOffline.textContent = '—';
    clearElement(findingsContent);

    clearElement(terminalLog);
    terminalLog.setAttribute('aria-live', 'polite');
    terminalPanel.hidden = true;

    dialogAdvice.open = false;
    dialogEmailLine.textContent = '';
    dialogReliefTitle.textContent = '';

    phase = 'idle';
    document.body.dataset.phase = 'idle';
    document.body.classList.remove('is-cracked');
    statusText.textContent = STATUS_IDLE;

    checkBtn.textContent = 'Check my password';
    checkBtn.disabled = false;

    isResetting = false;
    passwordInput.focus();
  }

  passwordInput.addEventListener('input', () => {
    if (passwordInput.value.length > 0) {
      emptyHint.hidden = true;
    }
  });

  passwordInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      startCheck();
    }
  });

  emailInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      startCheck();
    }
  });

  toggleBtn.addEventListener('click', toggleVisibility);
  checkBtn.addEventListener('click', startCheck);
  dialogResetBtn.addEventListener('click', resetAll);
  dialogCloseBtn.addEventListener('click', () => {
    if (roastDialog.open) {
      roastDialog.close();
    }
  });

  roastDialog.addEventListener('close', () => {
    if (!isResetting && phase === 'done') {
      checkBtn.focus();
    }
  });
})();
