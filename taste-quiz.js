(function (root) {
  'use strict';

  const steps = [
    {
      name: 'protein', label: 'Food', title: 'What are you in the mood for?',
      description: 'Start with the kind of dish you’d love to discover.',
      choices: [
        ['any', 'A little surprise', 'I’m open to anything on the menu.'],
        ['chicken', 'Chicken', 'A familiar favourite. A fresh direction.'],
        ['lamb', 'Lamb', 'Rich, warming and full of character.'],
        ['seafood', 'Fish & seafood', 'Fish, prawns and something a little different.'],
        ['vegetarian', 'Vegetarian', 'Dishes marked vegetarian or listed as vegan.'],
        ['vegan', 'Vegan', 'Explore choices from our dedicated vegan menu.']
      ]
    },
    {
      name: 'heat', label: 'Heat', title: 'How do you like your spice?',
      description: 'A gentle warmth or a little fire? Make it your kind of evening.',
      choices: [
        ['any', 'Happy to explore', 'Keep my options open.'],
        ['mild', 'Softly spiced', 'Choose dishes described as mild.'],
        ['medium', 'A lovely warmth', 'Meet in the middle with medium spice.'],
        ['hot', 'A little fire', 'I’m in the mood for a bolder kick.'],
        ['very-hot', 'Turn up the heat', 'Only dishes explicitly marked very hot.']
      ]
    },
    {
      name: 'flavour', label: 'Flavour', title: 'What flavour calls to you?',
      description: 'Follow your appetite. We’ll look for it in the menu descriptions.',
      choices: [
        ['any', 'Surprise me', 'Let’s see what catches my eye.'],
        ['creamy', 'Rich & creamy', 'Smooth sauces and a little indulgence.'],
        ['garlic', 'All about garlic', 'That unmistakable garlic character.'],
        ['tangy', 'Bright & tangy', 'Something with a lively, sharper note.'],
        ['tandoor', 'Tandoor & grill', 'The distinctive character of the tandoor.']
      ]
    },
    {
      name: 'course', label: 'Course', title: 'Where shall we begin?',
      description: 'Find a first bite, the main event or something lovely alongside.',
      choices: [
        ['any', 'A little of everything', 'Show me a place to start.'],
        ['starter', 'A first bite', 'Start the evening with something special.'],
        ['main', 'The main event', 'Find the centre of my meal.'],
        ['side', 'Something alongside', 'An accompaniment to complete the table.']
      ]
    }
  ];

  function enhanceTasteQuiz(form) {
    const doc = form?.ownerDocument || root.document;
    if (!form || !doc || form.dataset.tasteEnhanced) return null;
    const fields = form.querySelector('.finder-fields');
    const originalSubmit = form.querySelector('button[type="submit"], input[type="submit"]');
    const controls = steps.map((step) => form.elements.namedItem(step.name));
    if (!fields || !originalSubmit || controls.some((control) => !control)) return null;
    if (typeof form.requestSubmit !== 'function') return null;

    let currentStep = 0;
    let revealed = false;
    const visited = new Set();
    const fieldsWereHidden = fields.hidden;
    const submitWasHidden = originalSubmit.hidden;
    const motion = () => root.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    const create = (tag, className, text) => {
      const node = doc.createElement(tag);
      if (className) node.className = className;
      if (text) node.textContent = text;
      return node;
    };
    const quiz = create('section', 'taste-quiz');
    quiz.setAttribute('aria-label', 'Find your next favourite in four steps');
    const progress = create('div', 'taste-progress');
    const count = create('p', 'taste-step-count');
    const track = create('div', 'taste-progress-track');
    track.setAttribute('aria-hidden', 'true');
    const segments = steps.map(() => {
      const segment = create('span', 'taste-progress-segment');
      track.append(segment);
      return segment;
    });
    progress.append(count, track);
    const question = create('div', 'taste-question');
    const heading = create('h3', 'taste-question-title');
    heading.id = 'tasteQuestion';
    heading.tabIndex = -1;
    const description = create('p', 'taste-question-description');
    question.append(heading, description);
    const choices = create('div', 'taste-options');
    choices.setAttribute('role', 'group');
    choices.setAttribute('aria-labelledby', 'tasteQuestion');
    const status = create('p', 'taste-status');
    status.setAttribute('role', 'status');
    const navigation = create('div', 'taste-navigation');
    const back = create('button', 'taste-back');
    back.type = 'button';
    back.textContent = 'Back';
    const next = create('button', 'button button-dark taste-next');
    next.type = 'button';
    navigation.append(back, next);
    const summary = create('div', 'taste-summary');
    summary.setAttribute('role', 'group');
    summary.setAttribute('aria-label', 'Your choices. Select one to edit it.');
    quiz.append(progress, question, choices, status, navigation, summary);

    function focusQuestion() {
      heading.focus({ preventScroll: true });
      heading.scrollIntoView?.({ behavior: motion(), block: 'nearest' });
    }

    function goTo(index, focus = true) {
      if (!Number.isInteger(index) || index < 0 || index >= steps.length) return;
      currentStep = index;
      status.textContent = '';
      render();
      if (focus) focusQuestion();
    }

    function select(value) {
      const step = steps[currentStep];
      if (!step.choices.some((choice) => choice[0] === value)) return;
      controls[currentStep].value = value;
      visited.add(currentStep);
      revealed = false;
      render();
      const selected = [...choices.children].find((button) => button.dataset.tasteValue === value);
      selected?.focus({ preventScroll: true });
      status.textContent = `${step.choices.find((choice) => choice[0] === value)[1]} selected.`;
    }

    function render() {
      const step = steps[currentStep];
      quiz.dataset.step = String(currentStep + 1);
      quiz.classList.toggle('is-complete', revealed);
      count.textContent = `${currentStep + 1} of ${steps.length} · ${step.label}`;
      segments.forEach((segment, index) => {
        segment.dataset.state = index < currentStep ? 'complete' : index === currentStep ? 'current' : 'upcoming';
      });
      heading.textContent = step.title;
      description.textContent = step.description;
      choices.replaceChildren();
      step.choices.forEach(([value, label, help]) => {
        const button = create('button', 'taste-choice');
        button.type = 'button';
        button.dataset.tasteValue = value;
        button.setAttribute('aria-pressed', String(controls[currentStep].value === value));
        button.append(create('strong', 'taste-choice-label', label), create('span', 'taste-choice-description', help));
        button.addEventListener('click', () => select(value));
        choices.append(button);
      });
      back.hidden = currentStep === 0;
      next.textContent = currentStep === steps.length - 1 ? 'Reveal my matches' : 'Next';
      summary.replaceChildren();
      steps.forEach((item, index) => {
        const value = controls[index].value;
        if (!visited.has(index) && value === 'any') return;
        const choice = item.choices.find((candidate) => candidate[0] === value);
        if (!choice) return;
        const edit = create('button', 'taste-summary-chip', `${item.label}: ${choice[1]}`);
        edit.type = 'button';
        edit.dataset.tasteEdit = String(index);
        edit.setAttribute('aria-label', `Edit ${item.label.toLowerCase()} choice: ${choice[1]}`);
        edit.addEventListener('click', () => goTo(index));
        summary.append(edit);
      });
      summary.hidden = !summary.children.length;
    }

    function advance() {
      visited.add(currentStep);
      if (currentStep < steps.length - 1) { goTo(currentStep + 1); return; }
      if (!form.reportValidity()) return;
      revealed = true;
      render();
      form.requestSubmit();
      const results = doc.getElementById('finderResults');
      if (results) {
        results.setAttribute('tabindex', '-1');
        results.focus({ preventScroll: true });
        results.scrollIntoView?.({ behavior: motion(), block: 'start' });
      }
      status.textContent = 'Your menu matches are ready below.';
    }

    const onReset = () => {
      currentStep = 0;
      revealed = false;
      visited.clear();
      status.textContent = '';
      // Native reset restores select values after its reset event is dispatched.
      Promise.resolve().then(() => { render(); focusQuestion(); });
    };
    const onChange = () => { revealed = false; render(); };
    const resultsRegion = doc.getElementById('finderResults');
    const onResultsClick = () => {
      // The matcher's explicit broaden/reset controls update the native selects.
      // Read those values after their handlers, so this enhancement stays in sync.
      Promise.resolve().then(render);
    };
    back.addEventListener('click', () => goTo(currentStep - 1));
    next.addEventListener('click', advance);

    try {
      render();
      form.insertBefore(quiz, fields);
      // Hide only after the complete, working enhancement has been mounted.
      fields.hidden = true;
      originalSubmit.hidden = true;
      form.dataset.tasteEnhanced = 'true';
      form.addEventListener('reset', onReset);
      controls.forEach((control) => control.addEventListener('change', onChange));
      resultsRegion?.addEventListener('click', onResultsClick);
    } catch {
      quiz.remove();
      fields.hidden = fieldsWereHidden;
      originalSubmit.hidden = submitWasHidden;
      delete form.dataset.tasteEnhanced;
      return null;
    }
    return {
      get step() { return currentStep; },
      get element() { return quiz; },
      next: advance,
      back: () => goTo(currentStep - 1),
      goTo,
      select,
      destroy() {
        form.removeEventListener('reset', onReset);
        controls.forEach((control) => control.removeEventListener('change', onChange));
        resultsRegion?.removeEventListener('click', onResultsClick);
        quiz.remove();
        fields.hidden = fieldsWereHidden;
        originalSubmit.hidden = submitWasHidden;
        delete form.dataset.tasteEnhanced;
      }
    };
  }

  const api = { enhanceTasteQuiz, steps };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AdelinasTasteQuiz = api;
  if (root.document) enhanceTasteQuiz(root.document.getElementById('dishFinder'));
})(typeof window !== 'undefined' ? window : globalThis);
