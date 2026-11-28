/* StudySprite Pure Chat-First App Store & Chat Session Manager */

import { api } from "./api.js";
import { AgentChat } from "./components/AgentChat.js";
import { NavSidebar } from "./components/NavSidebar.js";

const STORAGE_KEY = "studysprite.chats.v1";

function loadChats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistChats(chats) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(chats.slice(0, 30)));
  } catch {
    // Ignore storage quota errors
  }
}

const state = {
  status: null,
  chats: loadChats(),
  activeChatId: null,
  syncing: false,
  syncNote: "",
  sending: false,
};

const root = document.getElementById("app");

function getActiveChat() {
  return state.chats.find((c) => c.id === state.activeChatId) || null;
}

function handleNewChat() {
  state.activeChatId = null;
  render();
}

function handleSelectChat(chatId) {
  state.activeChatId = chatId;
  render();
}

async function refreshStatus() {
  state.status = await api.getStatus();
}

async function handleSync() {
  state.syncing = true;
  state.syncNote = "";
  render();
  try {
    const res = await api.syncCanvas();
    state.syncNote = `Synced ${res.synced.courses} courses, ${res.synced.assignments} items`;
    await refreshStatus();
  } catch (err) {
    state.syncNote = err.message;
  } finally {
    state.syncing = false;
    render();
  }
}

async function handleSend(text) {
  let chat = getActiveChat();
  if (!chat) {
    chat = {
      id: `chat-${Date.now()}`,
      title: text.length > 36 ? `${text.slice(0, 36)}...` : text,
      messages: [],
    };
    state.chats = [chat, ...state.chats];
    state.activeChatId = chat.id;
  }

  const priorHistory = chat.messages.slice(-8);
  chat.messages = [...chat.messages, { role: "user", text }];
  persistChats(state.chats);
  state.sending = true;
  render();

  try {
    const res = await api.chat(text, priorHistory);
    chat.messages = [...chat.messages, { role: "assistant", text: res.reply }];
  } catch (err) {
    chat.messages = [...chat.messages, { role: "assistant", text: `Error: ${err.message}` }];
  } finally {
    persistChats(state.chats);
    state.sending = false;
    render();
  }
}

function render() {
  root.innerHTML = "";

  root.appendChild(
    NavSidebar({
      chats: state.chats,
      activeChatId: state.activeChatId,
      syncing: state.syncing,
      syncNote: state.syncNote,
      onNewChat: handleNewChat,
      onSelectChat: handleSelectChat,
      onSync: handleSync,
    })
  );

  const main = document.createElement("main");
  main.className = "ss-main-chat";
  const active = getActiveChat();
  main.appendChild(
    AgentChat({
      messages: active ? active.messages : [],
      sending: state.sending,
      status: state.status,
      onSend: handleSend,
    })
  );

  root.appendChild(main);
}

async function init() {
  render();
  try {
    await refreshStatus();
  } catch (err) {
    state.syncNote = err.message;
  }
  render();
}

init();
