'use strict';

const root = document.documentElement;
const theme = document.querySelector('#theme');
function labelTheme() {
  const label = root.dataset.scheme === 'light' ? 'Use dark theme' : 'Use light theme';
  theme.title = label;
  theme.setAttribute('aria-label', label);
}
labelTheme();
theme.addEventListener('click', () => {
  root.dataset.scheme = root.dataset.scheme === 'light' ? 'dark' : 'light';
  try { localStorage.setItem('scheme', root.dataset.scheme); } catch {}
  labelTheme();
});

for (const button of document.querySelectorAll('.copy-bib')) {
  button.addEventListener('click', async () => {
    const block = button.closest('details').querySelector('code');
    try {
      await navigator.clipboard.writeText(block.textContent);
      button.textContent = 'Copied';
    } catch {
      const selection = window.getSelection();
      selection.selectAllChildren(block);
      button.textContent = 'Selected for manual copy';
    }
    setTimeout(() => { button.textContent = 'Copy BibTeX'; }, 2500);
  });
}

// Earlier posts still have their original URLs and a separate archive search.
if (document.querySelector('#search')) {
  const dialog = document.querySelector('#search');
  const query = dialog.querySelector('input');
  const results = dialog.querySelector('.results');
  const projects = Array.from(document.querySelector('#search-projects').content.querySelectorAll('a'),
    a => ({ label: '项目', title: a.textContent, text: a.dataset.terms, href: a.href }));
  let articles;
  let loading = false;

  function renderResults() {
    const terms = query.value.trim().toLowerCase().split(/\s+/);
    const inTitle = item => terms.every(term => item.title.toLowerCase().includes(term));
    const matches = [...projects, ...(articles || [])].filter(item => {
      const text = (item.title + ' ' + item.text).toLowerCase();
      return terms.every(term => text.includes(term));
    }).sort((a, b) => Number(inTitle(b)) - Number(inTitle(a)));
    results.replaceChildren();
    for (const item of matches) {
      const a = document.createElement('a');
      const label = document.createElement('small');
      a.href = item.href;
      label.textContent = item.label;
      a.append(label, item.title);
      results.append(a);
    }
    if (!articles || !matches.length) {
      const status = document.createElement('p');
      status.textContent = loading ? '正在载入文章…' : !articles ? '文章索引加载失败，请稍后重试。' : '没有匹配的内容，试试更短的关键词。';
      results.append(status);
    }
    results.scrollTop = 0;
  }

  async function openSearch() {
    if (dialog.open) return;
    query.value = '';
    dialog.showModal();
    query.focus();
    if (articles || loading) return renderResults();
    loading = true;
    renderResults();
    try {
      const response = await fetch('/content.json');
      if (!response.ok) throw new Error('Missing search index');
      articles = (await response.json()).map(post => ({
        title: post.title,
        label: '文章',
        text: [post.text, ...post.tags.map(tag => tag.name)].join(' '),
        href: '/' + post.path
      }));
    } catch {
      articles = null;
    } finally {
      loading = false;
      renderResults();
    }
  }

  document.querySelector('#search-open').addEventListener('click', openSearch);
  document.querySelector('#search-close').addEventListener('click', () => dialog.close());
  query.addEventListener('input', renderResults);
  dialog.addEventListener('click', e => {
    if (e.target === dialog || e.target.closest('a')) dialog.close();
  });
  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      openSearch();
    }
  });
  dialog.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      dialog.close();
      return;
    }
    const links = Array.from(results.querySelectorAll('a'));
    if (event.key === 'Enter' && event.target === query) links[0]?.click();
    if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    const index = links.indexOf(document.activeElement);
    if (event.key === 'ArrowUp') (links[index - 1] || query).focus();
    else (links[index + 1] || query).focus();
  });
}

// Each link works as a plain fragment even without JavaScript.
const sections = Array.from(document.querySelectorAll('aside .toc a')).map(link => ({
  link, heading: document.getElementById(decodeURIComponent(link.hash.slice(1)))
})).filter(s => s.heading);
if (sections.length) {
  let current;
  const markSection = () => {
    const active = sections.filter(s => s.heading.getBoundingClientRect().top < 110).pop();
    if (active === current) return;
    current?.link.removeAttribute('aria-current');
    active?.link.setAttribute('aria-current', 'location');
    current = active;
  };
  addEventListener('scroll', markSection, { passive: true });
  markSection();
}

for (const img of document.querySelectorAll('.prose img')) {
  const anchor = document.createElement('a');
  if (img.closest('a')) continue;
  anchor.className = 'open-image';
  anchor.href = img.src;
  anchor.title = '查看原图';
  img.before(anchor);
  anchor.append(img);
}
