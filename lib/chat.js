/** Chat functionality */

class ChatManager {
  constructor(chatInput, sendChatBtn, chatContainer, chatMessages, networkManager) {
    this.chatInput = chatInput;
    this.sendChatBtn = sendChatBtn;
    this.chatContainer = chatContainer;
    this.chatMessages = chatMessages;
    this.networkManager = networkManager;
    this.isEnabled = false;

    this.init();
  }

  init() {
    // Initially disable chat until Free4Talk is ready
    this.chatInput.disabled = true;
    this.sendChatBtn.style.display = 'none';

    // Enable after a short delay
    setTimeout(() => {
      this.enable();
    }, 100);

    // Set up event handlers
    this.sendChatBtn.onclick = () => this.send();
    this.chatInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') this.send();
    });
  }

  enable() {
    this.isEnabled = true;
    this.chatInput.disabled = false;
    this.sendChatBtn.style.display = 'inline-block';
    this.chatContainer.style.display = 'block';
  }

  disable() {
    this.isEnabled = false;
    this.chatInput.disabled = true;
    this.sendChatBtn.style.display = 'none';
  }

  send() {
    const message = this.chatInput.value.trim();
    if (!message) return;

    this.networkManager.sendChat(message);
    this.chatInput.value = '';

    // Brief disable to prevent spam
    this.chatInput.disabled = true;
    setTimeout(() => {
      if (this.isEnabled) this.chatInput.disabled = false;
    }, 100);
  }

  /** Display incoming chat message */
  displayMessage(from, text) {
    const chatLine = document.createElement('div');
    chatLine.style.cssText = 'padding: 4px 8px; margin: 4px 0; background: #f0f0f0; border-radius: 4px; font-size: 0.75rem';
    chatLine.textContent = `${from}: ${text}`;

    this.chatMessages.appendChild(chatLine);
    this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
  }
}

export { ChatManager };
