(() => {
  'use strict';

  const SCORE_LABELS = [
    '0 / 4 · Critical Exposure',
    '1 / 4 · Non-Compliant',
    '2 / 4 · Marginal',
    '3 / 4 · Enterprise Standard',
    '4 / 4 · Executive Grade',
  ];

  const LIVE_SCORE_NAMES = [
    'Critical Exposure',
    'Non-Compliant',
    'Marginal',
    'Enterprise Standard',
    'Executive Grade',
  ];

  const STATUS_IDLE = 'LOCAL ENGINE · READY';
  const STATUS_UPLOADING = 'UPLINK ACTIVE · EXFILTRATING';
  const STATUS_COMPLETE = 'SIMULATION COMPLETE · 0 BYTES SENT';

  const ROAST_WITH_EMAIL =
    "And you gave us your email too. An email next to a password isn't a breach alert. It's a login. That pair is exactly what goes into combo lists, sorted by email provider and sold.";
  const ROAST_NO_EMAIL =
    "At least you didn't give us your email. Small mercies.";

  const passwordInput = document.getElementById('password-input');
  const emailInput = document.getElementById('email-input');
  const toggleBtn = document.getElementById('toggle-visibility');
  const emptyHint = document.getElementById('empty-hint');
  const meterBlock = document.getElementById('meter-block');
  const meterSummary = document.getElementById('meter-summary');
  const meterSegments = Array.from(document.querySelectorAll('.meter-segment'));
  const meterLiveStatus = document.getElementById('meter-live-status');
  const crackOnline = document.getElementById('crack-online');
  const crackOffline = document.getElementById('crack-offline');
  const findingsContent = document.getElementById('findings-content');
  const analyzeBtn = document.getElementById('analyze-btn');
  const statusText = document.getElementById('status-text');
  const telemetryPanel = document.getElementById('telemetry-panel');
  const telemetryLog = document.getElementById('telemetry-log');
  const sealsStage = document.getElementById('seals-stage');
  const revealStack = document.getElementById('reveal-stack');
  const roastSection = document.getElementById('roast-section');
  const roastHeading = document.getElementById('roast-heading');
  const roastEmailNote = document.getElementById('roast-email-note');
  const reliefEmailLine = document.getElementById('relief-email-line');
  const resetBtn = document.getElementById('reset-btn');

  let phase = 'idle';
  let timers = [];
  let liveDebounceTimer = null;
  let activeCursor = null;

  function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function clearAllTimers() {
    for (let i = 0; i < timers.length; i += 1) {
      window.clearTimeout(timers[i]);
    }
    timers = [];
    if (liveDebounceTimer !== null) {
      window.clearTimeout(liveDebounceTimer);
      liveDebounceTimer = null;
    }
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

  function setDefaultFindings() {
    clearElement(findingsContent);
    const p = document.createElement('p');
    p.className = 'finding-empty';
    p.textContent = 'Type a password above for real-time entropy scoring and crack-time estimates.';
    findingsContent.appendChild(p);
  }

  function renderFindings(feedback) {
    clearElement(findingsContent);
    const warning = feedback && typeof feedback.warning === 'string' ? feedback.warning.trim() : '';
    const suggestions =
      feedback && Array.isArray(feedback.suggestions) ? feedback.suggestions : [];

    if (!warning && suggestions.length === 0) {
      const p = document.createElement('p');
      p.className = 'finding-clean';
      p.textContent = 'No common dictionary patterns or predictable sequences detected.';
      findingsContent.appendChild(p);
      return;
    }

    if (warning) {
      const warnP = document.createElement('p');
      warnP.className = 'finding-warning';

      const prefix = document.createElement('span');
      prefix.className = 'finding-warning-prefix';
      prefix.textContent = 'Risk flag: ';

      const body = document.createTextNode(warning);
      warnP.appendChild(prefix);
      warnP.appendChild(body);
      findingsContent.appendChild(warnP);
    }

    if (suggestions.length > 0) {
      const list = document.createElement('ul');
      list.className = 'findings-list';
      for (let i = 0; i < suggestions.length; i += 1) {
        const li = document.createElement('li');
        li.textContent = suggestions[i];
        list.appendChild(li);
      }
      findingsContent.appendChild(list);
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

  function resetEvaluationDisplay() {
    setMeterSegments(0, 'empty');
    meterSummary.textContent = 'Awaiting input';
    crackOnline.textContent = '—';
    crackOffline.textContent = '—';
    setDefaultFindings();
    meterLiveStatus.textContent = '';
    if (liveDebounceTimer !== null) {
      window.clearTimeout(liveDebounceTimer);
      liveDebounceTimer = null;
    }
  }

  function evaluatePassword() {
    if (phase !== 'idle') {
      return;
    }

    const value = passwordInput.value;
    if (value.length > 0) {
      emptyHint.hidden = true;
    }

    if (value.length === 0) {
      analyzeBtn.disabled = true;
      resetEvaluationDisplay();
      return;
    }

    analyzeBtn.disabled = false;

    if (typeof window.zxcvbn !== 'function') {
      setMeterSegments(0, 'empty');
      meterSummary.textContent = 'Loading engine…';
      crackOnline.textContent = '—';
      crackOffline.textContent = '—';
      return;
    }

    const result = window.zxcvbn(value);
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

    if (liveDebounceTimer !== null) {
      window.clearTimeout(liveDebounceTimer);
    }
    liveDebounceTimer = window.setTimeout(() => {
      meterLiveStatus.textContent =
        'Strength: ' +
        score +
        ' of 4, ' +
        LIVE_SCORE_NAMES[score] +
        '. Offline crack time: ' +
        offlineTime +
        '.';
    }, 300);
  }

  function toggleVisibility() {
    if (phase !== 'idle') {
      return;
    }
    const isCurrentlyMasked = passwordInput.type === 'password';
    if (isCurrentlyMasked) {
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

    telemetryLog.appendChild(li);
  }

  function buildTelemetrySteps(maskedPw, maskedEmail, hasEmail, byteCount) {
    const steps = [
      {
        delay: 0,
        ts: '[00.0s]',
        parts: [{ type: 'text', value: 'Initializing VerySecure Enterprise Telemetry Agent v4.2.1...' }],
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
            revokeSeals: true,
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
            revokeSeals: true,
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

  function scrollToTarget(element, topOffset, reduced) {
    const rect = element.getBoundingClientRect();
    const targetTop = Math.max(0, rect.top + window.scrollY - topOffset);
    window.scrollTo({
      top: targetTop,
      behavior: reduced ? 'auto' : 'smooth',
    });
  }

  function completeSequence(hasEmail, reduced) {
    phase = 'roasted';
    document.body.dataset.phase = 'roasted';
    statusText.textContent = STATUS_COMPLETE;
    analyzeBtn.textContent = 'Enterprise analysis complete';

    roastEmailNote.textContent = hasEmail ? ROAST_WITH_EMAIL : ROAST_NO_EMAIL;
    reliefEmailLine.hidden = !hasEmail;

    revealStack.hidden = false;
    if (!reduced) {
      revealStack.classList.add('is-entering');
    } else {
      revealStack.classList.remove('is-entering');
    }

    scrollToTarget(roastSection, 24, reduced);
    roastHeading.focus({ preventScroll: true });
  }

  function startAnalysis() {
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

    phase = 'uploading';
    document.body.dataset.phase = 'uploading';

    passwordInput.disabled = true;
    emailInput.disabled = true;
    toggleBtn.disabled = true;
    analyzeBtn.disabled = true;
    analyzeBtn.textContent = 'Running enterprise analysis…';
    statusText.textContent = STATUS_UPLOADING;

    clearElement(telemetryLog);
    activeCursor = null;
    telemetryPanel.hidden = false;

    const steps = buildTelemetrySteps(maskedPw, maskedEmail, hasEmail, byteCount);
    const reduced = prefersReducedMotion();

    if (reduced) {
      telemetryLog.setAttribute('aria-live', 'off');
      for (let i = 0; i < steps.length; i += 1) {
        appendLogLine(steps[i], false);
      }
      sealsStage.classList.add('is-revoked');
      completeSequence(hasEmail, true);
      return;
    }

    telemetryLog.setAttribute('aria-live', 'polite');
    for (let i = 0; i < steps.length; i += 1) {
      const step = steps[i];
      schedule(() => {
        appendLogLine(step, !step.isFinalLine);
        if (step.revokeSeals) {
          sealsStage.classList.add('is-revoked');
        }
      }, step.delay);
    }

    schedule(() => {
      completeSequence(hasEmail, false);
    }, 7900);
  }

  function resetAll() {
    clearAllTimers();
    activeCursor = null;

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

    resetEvaluationDisplay();

    clearElement(telemetryLog);
    telemetryLog.setAttribute('aria-live', 'polite');
    telemetryPanel.hidden = true;

    revealStack.hidden = true;
    revealStack.classList.remove('is-entering');
    roastEmailNote.textContent = '';
    reliefEmailLine.hidden = true;

    phase = 'idle';
    document.body.dataset.phase = 'idle';
    statusText.textContent = STATUS_IDLE;
    sealsStage.classList.remove('is-revoked');

    analyzeBtn.textContent = 'Run full enterprise analysis';
    analyzeBtn.disabled = true;

    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
    passwordInput.focus({ preventScroll: true });
  }

  passwordInput.addEventListener('input', evaluatePassword);
  passwordInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      startAnalysis();
    }
  });
  emailInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      startAnalysis();
    }
  });

  toggleBtn.addEventListener('click', toggleVisibility);
  analyzeBtn.addEventListener('click', startAnalysis);
  resetBtn.addEventListener('click', resetAll);

  window.addEventListener('load', () => {
    if (phase === 'idle' && passwordInput.value.length > 0) {
      evaluatePassword();
    }
  });
})();
