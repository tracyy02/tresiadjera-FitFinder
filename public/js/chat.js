import { api } from './api.js';
import { t, getLang, applyI18n } from './i18n.js';
import { mountChrome, esc, icon } from './ui.js';

const state = {
  messages: [],
  typing: false,
  llmConfigured: false,
};

const msgsEl = () => document.getElementById('chat-messages');
const inputEl = () => document.getElementById('chat-input');
const sendEl = () => document.getElementById('chat-send');

function welcomeMessage() {
  return { role: 'bot', text: t('chat.welcome'), sources: [], provider: 'welcome' };
}

function renderSuggestions() {
  const host = document.getElementById('suggestions');
  if (!host) return;
  host.innerHTML = [1, 2, 3, 4]
    .map((n) => `<button type="button" class="suggestion" data-suggest="${n}">${esc(t(`chat.suggest${n}`))}</button>`)
    .join('');
  host.querySelectorAll('[data-suggest]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const text = t(`chat.suggest${btn.getAttribute('data-suggest')}`);
      sendMessage(text);
    })
  );
}

function renderMessages() {
  const host = msgsEl();
  if (!host) return;
  let html = '';
  for (const m of state.messages) {
    if (m.role === 'user') {
      html += `<div class="msg msg-user">${esc(m.text)}</div>`;
    } else {
      html += `<div class="msg msg-bot">${esc(m.text)}</div>`;
      if (m.sources && m.sources.length) {
        html += `<div class="msg-sources">${m.sources
          .map((s) => `<span class="badge">${esc(s.judul)}</span>`)
          .join('')}</div>`;
      }
    }
  }
  if (state.typing) {
    html += `<div class="msg msg-bot"><span class="typing"><i></i><i></i><i></i></span> ${esc(t('chat.thinking'))}</div>`;
  }
  host.innerHTML = html;
  host.scrollTop = host.scrollHeight;
}

async function sendMessage(textRaw) {
  const text = String(textRaw || '').trim();
  if (!text || state.typing) return;
  const input = inputEl();
  if (input && input.value.trim() === text) input.value = '';
  state.messages.push({ role: 'user', text });
  state.typing = true;
  renderMessages();
  const sendBtn = sendEl();
  if (sendBtn) sendBtn.disabled = true;
  try {
    const data = await api('/chat', { method: 'POST', body: { message: text, lang: getLang() } });
    state.llmConfigured = Boolean(data.llm_configured);
    state.messages.push({
      role: 'bot',
      text: data.answer,
      sources: data.sources || [],
      provider: data.provider,
    });
  } catch {
    state.messages.push({ role: 'bot', text: t('chat.error'), sources: [] });
  }
  state.typing = false;
  if (sendBtn) sendBtn.disabled = false;
  renderMessages();
  inputEl()?.focus();
}

async function init() {
  await mountChrome('chat');
  state.messages = [welcomeMessage()];
  renderSuggestions();
  renderMessages();

  document.getElementById('chat-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    sendMessage(inputEl()?.value || '');
  });
  document.getElementById('clear-chat')?.addEventListener('click', () => {
    state.messages = [welcomeMessage()];
    state.typing = false;
    renderMessages();
  });

  window.addEventListener('ff:langchange', () => {
    applyI18n();
    renderSuggestions();
    // Update the static welcome message if it is still the first message
    if (state.messages.length === 1 && state.messages[0].provider === 'welcome') {
      state.messages[0] = welcomeMessage();
    }
    renderMessages();
  });
}

init();
