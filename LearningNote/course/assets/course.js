/* English Helper — Full-Stack Course.
 * The lesson list below is the ONLY place lessons are registered: the sidebar, the home page,
 * the previous/next links and the progress tracking are all built from it. To add a lesson,
 * add its HTML file and one entry here. No external libraries, so it works offline from file://.
 */
(function () {
  'use strict';

  const PARTS = [
    {
      id: 'A', title: 'Part A · Foundations', level: 'beginner',
      intro: 'How the web works, the JavaScript and TypeScript you need, and how this repository is organised.',
      lessons: [
        ['01-how-the-web-works', 'How the web works', 30],
        ['02-javascript-essentials', 'JavaScript essentials', 60],
        ['03-async-javascript', 'Asynchronous JavaScript: promises, async/await, fetch', 45],
        ['04-typescript-essentials', 'TypeScript essentials', 60],
        ['05-node-npm-and-the-project', 'Node.js, npm and a tour of this project', 40],
      ],
    },
    {
      id: 'B', title: 'Part B · Backend: PostgreSQL, Express, Node', level: 'beginner',
      intro: 'Store data in PostgreSQL, talk to it with Prisma, and build a clean REST API with Express.',
      lessons: [
        ['06-sql-and-postgresql', 'SQL and PostgreSQL basics', 60],
        ['07-prisma-schema-and-migrations', 'Prisma: schema, migrations and queries', 50],
        ['08-express-basics', 'Express basics: app, middleware, routes', 50],
        ['09-layered-api', 'A layered API: routes, controllers, services, repositories', 60],
        ['10-validation-with-zod', 'Validating input with Zod', 45],
        ['11-errors-config-logging', 'Errors, configuration and logging', 50],
        ['12-pagination-and-search', 'Pagination, sorting and search', 40],
        ['13-file-uploads', 'File uploads done safely', 50],
        ['14-testing-the-backend', 'Testing the backend: unit and integration tests', 60],
      ],
    },
    {
      id: 'C', title: 'Part C · Frontend: React WebApp', level: 'intermediate',
      intro: 'Build user interfaces with React: components, state, effects, routing, data fetching and tests.',
      lessons: [
        ['15-react-components-and-jsx', 'React components, JSX and props', 60],
        ['16-react-state-and-events', 'State, events and forms', 60],
        ['17-react-effects-and-refs', 'Effects, refs and custom hooks', 60],
        ['18-routing-and-lazy-pages', 'Routing and lazy-loaded pages', 45],
        ['19-fetching-data-tanstack-query', 'Fetching data: the HTTP client and TanStack Query', 60],
        ['20-refine-and-ant-design', 'Refine and Ant Design: CRUD screens fast', 50],
        ['21-usereducer-and-context', 'Complex state: useReducer and Context', 60],
        ['22-i18n-theme-accessibility', 'Translations, theme tokens and accessibility', 45],
        ['23-testing-react', 'Testing React the way users use it', 60],
      ],
    },
    {
      id: 'D', title: 'Part D · Advanced full-stack', level: 'advanced',
      intro: 'Business rules you can trust, data safety, security and accounts, streaming, and shipping changes.',
      lessons: [
        ['24-business-rules-pure-functions', 'Business rules as pure functions', 60],
        ['25-transactions-locks-idempotency', 'Transactions, row locks and idempotency', 60],
        ['26-auth-passwords-sessions-cookies', 'Accounts on the server: passwords, sessions, cookies', 70],
        ['27-auth-in-the-client', 'Accounts in the client: guards, 401s and caches', 45],
        ['28-google-sign-in-and-jwt', 'Sign in with Google: verifying a JWT', 60],
        ['29-backup-streaming-and-import', 'Backup: streaming export and all-or-nothing import', 60],
        ['30-evolving-data-and-shipping', 'Changing live data and shipping quality', 50],
      ],
    },
    {
      id: 'E', title: 'Part E · Mobile: React Native with Expo', level: 'intermediate',
      intro: 'Reuse what you know from React to build an Android app that talks to the same API.',
      lessons: [
        ['31-react-native-basics', 'React Native basics: from the web to the phone', 50],
        ['32-expo-router-navigation', 'Expo Router: folders are screens', 45],
        ['33-mobile-networking-and-cookies', 'Networking on a phone: localhost, cookies, HTTP', 45],
        ['34-native-features', 'Native features: camera, files, share sheet, app focus', 50],
        ['35-testing-and-building-mobile', 'Testing and building the mobile app', 50],
      ],
    },
    {
      id: 'F', title: 'Part F · Mastery', level: 'advanced',
      intro: 'Find bugs like a professional, then prove what you learned by adding a feature to every layer.',
      lessons: [
        ['36-debugging-playbook', 'The debugging playbook', 40],
        ['37-capstone-note-field', 'Capstone: add a field through every layer', 120],
      ],
    },
  ];

  const LESSONS = PARTS.flatMap((part) =>
    part.lessons.map(([id, title, minutes]) => ({ id, title, minutes, part, num: id.slice(0, 2) })),
  );
  const STORAGE_KEY = 'eh-course-done';
  const LEVEL_LABEL = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };

  /* ---------- progress (localStorage; silently disabled if the browser blocks it) ---------- */
  function readDone() {
    try { return new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')); } catch { return new Set(); }
  }
  function writeDone(set) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify([...set])); } catch { /* storage blocked */ }
  }

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs || {})) {
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else node.setAttribute(key, value);
    }
    for (const child of children) node.append(child);
    return node;
  }

  /* ---------- sidebar ---------- */
  function buildSidebar(currentId) {
    const sidebar = document.getElementById('sidebar');
    if (!sidebar) return;
    const done = readDone();
    sidebar.replaceChildren();
    sidebar.append(
      el('a', { class: 'brand', href: 'index.html' }, 'English Helper ', el('span', { text: 'Full-Stack Course' })),
      el('p', { class: 'progress-line', text: `${done.size} of ${LESSONS.length} lessons completed` }),
    );
    for (const part of PARTS) {
      sidebar.append(el('h3', { text: part.title }));
      const list = el('ol');
      for (const [id, title] of part.lessons) {
        const link = el('a', { href: `${id}.html` }, el('span', { class: 'num', text: id.slice(0, 2) }), el('span', { text: title }));
        if (id === currentId) { link.classList.add('current'); link.setAttribute('aria-current', 'page'); }
        if (done.has(id)) link.classList.add('done');
        list.append(el('li', {}, link));
      }
      sidebar.append(list);
    }
    // Scroll only the sidebar (scrollIntoView would also scroll the page away from the title).
    const current = sidebar.querySelector('.current');
    if (current) sidebar.scrollTop = current.offsetTop - sidebar.clientHeight / 2;

    const toggle = el('button', { class: 'menu-toggle', type: 'button', 'aria-label': 'Open lesson list' }, '☰ Lessons');
    toggle.addEventListener('click', () => document.body.classList.toggle('nav-open'));
    document.body.append(toggle);
  }

  /* ---------- lesson footer: complete button + previous / next ---------- */
  function buildLessonFooter(currentId) {
    const main = document.querySelector('main.lesson');
    const index = LESSONS.findIndex((lesson) => lesson.id === currentId);
    if (!main || index < 0) return;

    const foot = el('footer', { class: 'lesson-foot' });
    const button = el('button', { class: 'complete-btn', type: 'button' });
    const render = () => {
      const isDone = readDone().has(currentId);
      button.textContent = isDone ? '✓ Completed — click to undo' : 'Mark this lesson as complete';
      button.classList.toggle('is-done', isDone);
    };
    button.addEventListener('click', () => {
      const done = readDone();
      if (done.has(currentId)) done.delete(currentId); else done.add(currentId);
      writeDone(done);
      render();
      buildSidebar(currentId);
    });
    render();
    foot.append(button);

    const pager = el('nav', { class: 'pager', 'aria-label': 'Lesson navigation' });
    const prev = LESSONS[index - 1];
    const next = LESSONS[index + 1];
    pager.append(prev
      ? el('a', { class: 'prev', href: `${prev.id}.html` }, el('small', { text: '← Previous' }), `${prev.num} · ${prev.title}`)
      : el('a', { class: 'prev', href: 'index.html' }, el('small', { text: '← Back' }), 'Course home'));
    pager.append(next
      ? el('a', { class: 'next', href: `${next.id}.html` }, el('small', { text: 'Next →' }), `${next.num} · ${next.title}`)
      : el('a', { class: 'next', href: 'index.html' }, el('small', { text: 'Finished →' }), 'Course home'));
    foot.append(pager);
    main.append(foot);
  }

  /* ---------- table of contents from the h2 headings ---------- */
  function buildToc() {
    const toc = document.getElementById('toc');
    if (!toc) return;
    const headings = [...document.querySelectorAll('main.lesson h2')].filter((h) => !h.closest('.goals, .summary, .prereq'));
    if (headings.length === 0) return;
    const list = el('ol');
    headings.forEach((heading, i) => {
      if (!heading.id) heading.id = `s${i + 1}`;
      list.append(el('li', {}, el('a', { href: `#${heading.id}`, text: heading.textContent })));
    });
    toc.append(el('strong', { text: 'On this page' }), list);
  }

  /* ---------- home page ---------- */
  function buildHome() {
    const container = document.getElementById('parts');
    if (!container) return;
    const done = readDone();
    for (const part of PARTS) {
      const list = el('ol');
      for (const [id, title, minutes] of part.lessons) {
        const item = el('li', {},
          el('span', { class: 'num', text: id.slice(0, 2) }),
          el('a', { href: `${id}.html`, text: title }),
          el('span', { class: 'min', text: `${minutes} min` }));
        if (done.has(id)) item.classList.add('done');
        list.append(item);
      }
      const total = part.lessons.reduce((sum, [, , minutes]) => sum + minutes, 0);
      container.append(el('section', { class: 'part-card' },
        el('h2', { text: part.title }),
        el('p', {}, el('span', { class: `badge ${part.level}`, text: LEVEL_LABEL[part.level] }), ` ${part.intro} (about ${Math.round(total / 60 * 10) / 10} h)`),
        list));
    }
    const bar = document.getElementById('overall-bar');
    const text = document.getElementById('overall-text');
    if (bar) bar.style.width = `${Math.round((done.size / LESSONS.length) * 100)}%`;
    if (text) text.textContent = `${done.size} of ${LESSONS.length} lessons completed`;
    const reset = document.getElementById('reset-progress');
    if (reset) reset.addEventListener('click', () => {
      if (confirm('Clear your progress for every lesson?')) { writeDone(new Set()); location.reload(); }
    });
  }

  /* ---------- copy buttons ---------- */
  function addCopyButtons() {
    for (const pre of document.querySelectorAll('pre:not(.diagram)')) {
      const button = el('button', { class: 'copy-btn', type: 'button', text: 'Copy' });
      button.addEventListener('click', () => {
        const code = pre.querySelector('code') || pre;
        navigator.clipboard.writeText(code.textContent).then(
          () => { button.textContent = 'Copied'; setTimeout(() => { button.textContent = 'Copy'; }, 1200); },
          () => { button.textContent = 'Select & copy'; },
        );
      });
      pre.append(button);
    }
  }

  /* ---------- tiny syntax highlighter ----------
   * Works on the text of <code class="language-x">: comments, strings, numbers and words are
   * matched by one regular expression, then words are classified. It is deliberately simple:
   * good enough to read, not a full parser. */
  const TS_KEYWORDS = new Set(('abstract as async await break case catch class const continue default delete do else enum export extends ' +
    'false finally for from function get if implements import in instanceof interface let new null of private protected public ' +
    'readonly return satisfies set static super switch this throw true try type typeof undefined var void while yield keyof never unknown any ' +
    'string number boolean').split(' '));
  const SQL_KEYWORDS = new Set(('select from where and or not insert into values update set delete create table alter add column primary key ' +
    'foreign references constraint check unique index on join left right inner outer group by order asc desc limit offset as null is ' +
    'default text varchar integer int boolean timestamptz timestamp uuid begin commit rollback for returning like ilike in exists count ' +
    'distinct having case when then else end drop if cascade with lock nulls first last true false').split(' '));
  const PRISMA_KEYWORDS = new Set('model enum generator datasource provider output url String Int Boolean DateTime Json Bytes'.split(' '));
  const JSON_KEYWORDS = new Set(['true', 'false', 'null']);

  const SOURCE = {
    clike: /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)|(\b\d[\d_]*(?:\.\d+)?\b)|([A-Za-z_$@][\w$]*)/g,
    sql: /(--[^\n]*)|('(?:''|[^'])*'|"[^"\n]*")|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][\w]*)/g,
    shell: /((?:^|\s)#[^\n]*)|('[^'\n]*'|"(?:\\.|[^"\\\n])*")|(\b\d+\b)|([A-Za-z_][\w-]*)/g,
  };
  const SHELL_KEYWORDS = new Set('npm npx node git cd docker adb curl cat ls run install test dev build'.split(' '));

  function escapeHtml(text) {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function highlight(code) {
    const match = /language-(\w+)/.exec(code.className);
    if (!match) return;
    const lang = match[1];
    let re; let keywords; let caseInsensitive = false; let classifyTypes = true;
    if (['ts', 'tsx', 'js', 'jsx', 'javascript', 'typescript'].includes(lang)) { re = SOURCE.clike; keywords = TS_KEYWORDS; }
    else if (lang === 'prisma') { re = SOURCE.clike; keywords = PRISMA_KEYWORDS; }
    else if (lang === 'json') { re = SOURCE.clike; keywords = JSON_KEYWORDS; classifyTypes = false; }
    else if (lang === 'sql') { re = SOURCE.sql; keywords = SQL_KEYWORDS; caseInsensitive = true; classifyTypes = false; }
    else if (['bash', 'sh', 'shell', 'powershell'].includes(lang)) { re = SOURCE.shell; keywords = SHELL_KEYWORDS; classifyTypes = false; }
    else return;

    const src = code.textContent;
    let out = '';
    let last = 0;
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(src)) !== null) {
      out += escapeHtml(src.slice(last, m.index));
      const [text, comment, string, number, word] = m;
      if (comment !== undefined) out += `<span class="tok-com">${escapeHtml(text)}</span>`;
      else if (string !== undefined) out += `<span class="tok-str">${escapeHtml(text)}</span>`;
      else if (number !== undefined) out += `<span class="tok-num">${text}</span>`;
      else if (word !== undefined) {
        const key = caseInsensitive ? word.toLowerCase() : word;
        const nextChar = src.slice(re.lastIndex).match(/^\s*(.)/);
        if (keywords.has(key)) out += `<span class="tok-kw">${escapeHtml(word)}</span>`;
        else if (word.startsWith('@')) out += `<span class="tok-kw">${escapeHtml(word)}</span>`;
        else if (classifyTypes && /^[A-Z]/.test(word)) out += `<span class="tok-type">${escapeHtml(word)}</span>`;
        else if (nextChar && nextChar[1] === '(') out += `<span class="tok-fn">${escapeHtml(word)}</span>`;
        else out += escapeHtml(word);
      } else out += escapeHtml(text);
      last = re.lastIndex;
      if (text.length === 0) re.lastIndex += 1;
    }
    out += escapeHtml(src.slice(last));
    code.innerHTML = out;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const currentId = document.body.dataset.lesson;
    buildSidebar(currentId);
    if (currentId) { buildToc(); buildLessonFooter(currentId); }
    buildHome();
    document.querySelectorAll('pre code[class*="language-"]').forEach(highlight);
    addCopyButtons();
    // Close the mobile menu after choosing a lesson.
    document.getElementById('sidebar')?.addEventListener('click', (event) => {
      if (event.target.closest('a')) document.body.classList.remove('nav-open');
    });
  });
})();
