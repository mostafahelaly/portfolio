(() => {
  'use strict';
  const doc = document;
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hoverPreference = window.matchMedia('(hover: hover) and (pointer: fine)');
  const root = doc.documentElement;
  root.classList.add('motion-ready');

  // Keep below-fold content visible without JS or when motion is reduced.
  const revealTargets = [...doc.querySelectorAll('.section-intro, .case, .lab-card, .toolkit-card, .certificates, .experience-card, .about-card, .contact-card')];
  let observer;
  function clearReveals() {
    if (observer) observer.disconnect();
    revealTargets.forEach(el => el.classList.remove('reveal-armed', 'is-visible'));
  }
  function installReveals() {
    clearReveals();
    if (motionPreference.matches || !('IntersectionObserver' in window)) return;
    observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, {threshold: 0, rootMargin:'0px 0px -4% 0px'});
    revealTargets.forEach(el => {
      // Don't hide content already on screen or above the viewport after refresh.
      if (el.getBoundingClientRect().top <= window.innerHeight) return;
      el.classList.add('reveal-armed');
      observer.observe(el);
    });
  }
  installReveals();

  // Top progress and scrollspy use one passive event and one animation-frame callback.
  const progress = doc.querySelector('.reading-progress span');
  const navLinks = [...doc.querySelectorAll('.nav nav a[href^="#"]')];
  const sectionLinks = navLinks.map(link => ({ link, section: doc.querySelector(link.getAttribute('href')) })).filter(x => x.section);
  const header = doc.querySelector('.site-header');
  let queued = false;
  function updateScroll() {
    queued = false;
    const y = window.scrollY || 0;
    const max = Math.max(0, root.scrollHeight - window.innerHeight);
    if (progress) progress.style.transform = 'scaleX(' + (max ? Math.min(1, Math.max(0, y / max)) : 0) + ')';
    const offset = (header ? header.getBoundingClientRect().height : 0) + 110;
    let active = null;
    for (const item of sectionLinks) if (item.section.getBoundingClientRect().top <= offset) active = item.link;
    if (max > 0 && y >= max - 3) active = sectionLinks.at(-1)?.link || active;
    navLinks.forEach(link => {
      if (link === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  function queueScroll() { if (!queued) { queued = true; requestAnimationFrame(updateScroll); } }
  window.addEventListener('scroll', queueScroll, {passive:true});
  window.addEventListener('resize', queueScroll, {passive:true});
  doc.addEventListener('toggle', queueScroll, true);
  queueScroll();

  // Loop the architectural flow automatically, without running off-screen.
  const diagram = doc.querySelector('#architecture-demo');
  const flowToggle = doc.querySelector('.flow-toggle');
  const flowStatus = doc.querySelector('#flow-status');
  let pausedByUser = false;
  let diagramVisible = true;
  function syncFlow() {
    if (!diagram) return;
    const enabled = !motionPreference.matches;
    diagram.classList.toggle('is-flowing', enabled);
    diagram.classList.toggle('flow-paused', !diagramVisible || doc.hidden || pausedByUser);
    if (flowToggle) {
      flowToggle.hidden = !enabled;
      flowToggle.textContent = pausedByUser ? 'Resume animation' : 'Pause animation';
      flowToggle.setAttribute('aria-label', pausedByUser ? 'Resume architecture animation' : 'Pause architecture animation');
    }
  }
  if (diagram && 'IntersectionObserver' in window) {
    const flowObserver = new IntersectionObserver(entries => {
      diagramVisible = entries[0].isIntersecting;
      syncFlow();
    }, {threshold:0});
    flowObserver.observe(diagram);
  }
  doc.addEventListener('visibilitychange', syncFlow);
  if (flowToggle) flowToggle.addEventListener('click', () => {
    pausedByUser = !pausedByUser;
    syncFlow();
    if (flowStatus) flowStatus.textContent = pausedByUser ? 'Architecture animation paused.' : 'Architecture animation resumed.';
  });
  syncFlow();

  // Keep native <details> semantics, enhancing the height transition when supported.
  // Rapid repeated toggles reverse from the current rendered height instead of jumping.
  const disclosureStates = [];
  doc.querySelectorAll('details').forEach(details => {
    const summary = details.querySelector('summary');
    const panel = details.querySelector('.disclosure-content');
    if (!summary || !panel || typeof panel.animate !== 'function') return;
    const state = { details, summary, panel, targetOpen: details.open, animation: null };
    disclosureStates.push(state);
    function settle(open) {
      if (state.animation) {
        state.animation.cancel();
        state.animation = null;
      }
      details.open = open;
      state.targetOpen = open;
      details.classList.remove('is-closing');
      panel.style.removeProperty('height');
      panel.style.removeProperty('opacity');
      panel.style.removeProperty('overflow');
      queueScroll();
    }
    state.settle = settle;
    summary.addEventListener('click', event => {
      if (motionPreference.matches) return;
      event.preventDefault();
      const nextOpen = !(state.animation ? state.targetOpen : details.open);
      const startHeight = details.open ? panel.getBoundingClientRect().height : 0;
      const startOpacity = details.open ? Number(getComputedStyle(panel).opacity) : 0;
      if (state.animation) {
        state.animation.cancel();
        state.animation = null;
      }
      state.targetOpen = nextOpen;
      details.open = true;
      details.classList.toggle('is-closing', !nextOpen);
      panel.style.height = 'auto';
      panel.style.opacity = '1';
      const endHeight = nextOpen ? panel.getBoundingClientRect().height : 0;
      const endOpacity = nextOpen ? 1 : 0;
      panel.style.overflow = 'hidden';
      panel.style.height = startHeight + 'px';
      panel.style.opacity = String(startOpacity);
      const animation = panel.animate(
        [{height:startHeight + 'px', opacity:startOpacity}, {height:endHeight + 'px', opacity:endOpacity}],
        {duration: nextOpen ? 340 : 260, easing:'cubic-bezier(.22,.72,.24,1)', fill:'forwards'}
      );
      state.animation = animation;
      animation.onfinish = () => {
        if (state.animation !== animation) return;
        settle(nextOpen);
      };
      queueScroll();
    });
  });

  // Illustrated gesture feedback. No webcam, app permissions, or external network calls.
  const pose = doc.querySelector('#pose-illustration');
  const poseControls = doc.querySelector('.pose-controls');
  const poseStatus = doc.querySelector('#pose-status');
  if (pose && poseControls) {
    const buttons = [...poseControls.querySelectorAll('button[data-selection]')];
    poseControls.hidden = false;
    buttons.forEach(button => button.addEventListener('click', () => {
      const selection = button.dataset.selection;
      if (!['question','good','mute'].includes(selection)) return;
      pose.dataset.pose = selection;
      buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      if (poseStatus) poseStatus.textContent = button.textContent + ' emote selected in illustration.';
    }));
  }

  // Local pointer spotlights only for a precise mouse, with no tracking on touch.
  const arts = [...doc.querySelectorAll('.case-art, .lab-art')];
  arts.forEach(art => {
    art.addEventListener('pointermove', event => {
      if (!hoverPreference.matches || motionPreference.matches) return;
      const bounds = art.getBoundingClientRect();
      art.style.setProperty('--spot-x', (event.clientX - bounds.left) + 'px');
      art.style.setProperty('--spot-y', (event.clientY - bounds.top) + 'px');
    }, {passive:true});
    art.addEventListener('pointerleave', () => {
      art.style.removeProperty('--spot-x'); art.style.removeProperty('--spot-y');
    }, {passive:true});
  });
  const onMotionChange = () => {
    root.classList.toggle('motion-ready', !motionPreference.matches);
    syncFlow();
    if (motionPreference.matches) disclosureStates.forEach(state => { if (state.animation) state.settle(state.targetOpen); });
    if (motionPreference.matches) clearReveals();
    else installReveals();
    queueScroll();
  };
  if (motionPreference.addEventListener) motionPreference.addEventListener('change', onMotionChange);
  else if (motionPreference.addListener) motionPreference.addListener(onMotionChange);
  if (motionPreference.matches) root.classList.remove('motion-ready');
})();
