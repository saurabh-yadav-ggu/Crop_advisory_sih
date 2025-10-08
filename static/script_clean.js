// Main application
class ChatApp {
    constructor() {
        // Initialize DOM elements
        this.initializeElements();
        
        // Initialize state
        this.messages = [];
        this.editingMessageId = null;
        this.isListening = false;
        
        // Initialize the app
        this.initializeEventListeners();
        this.initializeVoiceRecognition();
        this.initializeInput();
    }
    
    initializeElements() {
        // DOM Elements
        this.chatMessages = document.getElementById('chat-messages');
        this.userInput = document.getElementById('user-input');
        this.sendButton = document.getElementById('send-button');
        this.imageUpload = document.getElementById('image-upload');
        this.fileInput = document.getElementById('file-input');
        this.voiceButton = document.getElementById('voice-button');
        this.clearChatButton = document.getElementById('clear-chat');
        
        // UI Elements
        this.sideMenu = document.querySelector('.side-menu');
        this.menuToggle = document.getElementById('menu-toggle');
        this.menuToggleMobile = document.querySelector('.menu-toggle-mobile');
        this.profileToggle = document.getElementById('profile-toggle');
        this.profilePanel = document.querySelector('.profile-panel');
        this.closeProfilePanel = document.querySelector('.close-panel');
    }
    
    initializeInput() {
        if (!this.userInput) return;
        
        // Auto-resize textarea
        this.userInput.addEventListener('input', () => {
            this.userInput.style.height = 'auto';
            this.userInput.style.height = (this.userInput.scrollHeight) + 'px';
        });
        
        // Focus the input field on page load
        this.userInput.focus();
    }
    
    initializeEventListeners() {
        // Menu toggle
        if (this.menuToggle) {
            this.menuToggle.addEventListener('click', () => this.toggleSideMenu());
        }
        if (this.menuToggleMobile) {
            this.menuToggleMobile.addEventListener('click', () => this.toggleSideMenu());
        }
        
        // Profile panel
        if (this.profileToggle) {
            this.profileToggle.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleProfilePanel();
            });
        }
        
        if (this.closeProfilePanel) {
            this.closeProfilePanel.addEventListener('click', () => this.toggleProfilePanel());
        }
        
        // Close profile panel when clicking outside
        document.addEventListener('click', (e) => {
            if (this.profilePanel && !this.profilePanel.contains(e.target) && 
                this.profileToggle && !this.profileToggle.contains(e.target)) {
                this.toggleProfilePanel();
            }
        });
        
        // Close with Escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.profilePanel && this.profilePanel.classList.contains('open')) {
                this.toggleProfilePanel();
            }
        });
        
        // Message input
        if (this.sendButton) {
            this.sendButton.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.sendMessage();
            });
            
            // Ensure button is clickable
            this.sendButton.style.pointerEvents = 'auto';
            this.sendButton.style.cursor = 'pointer';
        }
        
        if (this.userInput) {
            this.userInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    this.sendMessage();
                }
            });
        }
        
        // File upload
        if (this.imageUpload && this.fileInput) {
            this.imageUpload.addEventListener('click', () => this.fileInput.click());
            this.fileInput.addEventListener('change', (e) => this.handleFileUpload(e));
        }
        
        // Clear chat
        if (this.clearChatButton) {
            this.clearChatButton.addEventListener('click', () => this.clearChat());
        }
    }
    
    // Toggle side menu
    toggleSideMenu() {
        if (!this.sideMenu || !this.menuToggle) return;
        
        this.sideMenu.classList.toggle('expanded');
        const isExpanded = this.sideMenu.classList.contains('expanded');
        this.menuToggle.setAttribute('aria-expanded', isExpanded);
        
        // Mobile view handling
        if (window.innerWidth <= 992) {
            document.body.classList.toggle('menu-open', isExpanded);
            document.documentElement.style.overflow = isExpanded ? 'hidden' : '';
            
            // Add overlay for mobile
            let overlay = document.querySelector('.mobile-menu-overlay');
            if (isExpanded && !overlay) {
                overlay = document.createElement('div');
                overlay.className = 'mobile-menu-overlay';
                overlay.addEventListener('click', () => this.toggleSideMenu());
                document.body.appendChild(overlay);
            } else if (!isExpanded && overlay) {
                overlay.remove();
            }
        }
    }
    
    // Toggle profile panel
    toggleProfilePanel() {
        if (!this.profilePanel || !this.profileToggle) return;
        
        const isOpen = this.profilePanel.classList.toggle('open');
        this.profileToggle.setAttribute('aria-expanded', isOpen);
        
        // For mobile view
        if (window.innerWidth <= 992) {
            document.body.classList.toggle('profile-open', isOpen);
            document.documentElement.style.overflow = isOpen ? 'hidden' : '';
            
            // Add overlay for mobile
            let overlay = document.querySelector('.profile-overlay');
            if (isOpen && !overlay) {
                overlay = document.createElement('div');
                overlay.className = 'profile-overlay';
                overlay.addEventListener('click', () => this.toggleProfilePanel());
                document.body.appendChild(overlay);
            } else if (!isOpen && overlay) {
                overlay.remove();
            }
        }
    }
    
    // Send message
    async sendMessage() {
        if (!this.userInput) return;
        
        const message = this.userInput.value.trim();
        if (!message) return;
        
        try {
            // Add user message to chat
            this.addMessage(message, true);
            
            // Clear input
            this.userInput.value = '';
            this.userInput.style.height = 'auto';
            
            // Show typing indicator
            this.showTypingIndicator();
            
            try {
                // Send message to server and get response
                const response = await this.sendMessageToServer(message);
                
                // Simulate typing delay
                await new Promise(resolve => setTimeout(resolve, 1000));
                
                // Remove typing indicator
                this.removeTypingIndicator();
                
                // Add bot response
                if (response && response.response) {
                    this.addMessage(response.response, false);
                } else {
                    this.addMessage("I'm sorry, I couldn't process your request. Please try again.", false);
                }
            } catch (error) {
                console.error('Error sending message:', error);
                this.removeTypingIndicator();
                this.addMessage("Sorry, I encountered an error. Please try again.", false);
            }
        } catch (error) {
            console.error('Error in sendMessage:', error);
            this.removeTypingIndicator();
        }
    }
    
    // Send message to the server
    async sendMessageToServer(message) {
        try {
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ message })
            });

            if (!response.ok) {
                throw new Error('Network response was not ok');
            }

            return await response.json();
        } catch (error) {
            console.error('Error sending message to server:', error);
            throw error;
        }
    }
    
    // Add message to chat
    addMessage(content, isUser = false, messageId = null) {
        if (!this.chatMessages) return;
        
        const messageDiv = document.createElement('div');
        const id = messageId || this.generateId();
        messageDiv.className = `message ${isUser ? 'user-message' : 'bot-message'}`;
        messageDiv.setAttribute('data-message-id', id);
        
        // Add avatar
        const avatar = document.createElement('div');
        avatar.className = 'message-avatar';
        avatar.innerHTML = isUser ? '<i class="fas fa-user"></i>' : '<i class="fas fa-robot"></i>';
        
        // Message content
        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';
        contentDiv.textContent = content;
        
        // Message actions
        const actionsDiv = document.createElement('div');
        actionsDiv.className = 'message-actions';
        
        // Copy button
        const copyButton = document.createElement('button');
        copyButton.className = 'message-action';
        copyButton.title = 'Copy';
        copyButton.innerHTML = '<i class="far fa-copy"></i>';
        copyButton.addEventListener('click', () => this.copyToClipboard(content));
        
        actionsDiv.appendChild(copyButton);
        
        // Append all elements
        messageDiv.appendChild(avatar);
        messageDiv.appendChild(contentDiv);
        messageDiv.appendChild(actionsDiv);
        
        // Add to chat
        this.chatMessages.appendChild(messageDiv);
        
        // Scroll to bottom
        this.scrollToBottom();
        
        // Add to messages array
        this.messages.push({
            id,
            content,
            isUser,
            timestamp: new Date().toISOString()
        });
        
        return id;
    }
    
    // Show typing indicator
    showTypingIndicator() {
        if (!this.chatMessages) return;
        
        const typingDiv = document.createElement('div');
        typingDiv.className = 'typing-indicator';
        typingDiv.id = 'typing-indicator';
        
        for (let i = 0; i < 3; i++) {
            const dot = document.createElement('span');
            dot.className = 'typing-dot';
            typingDiv.appendChild(dot);
        }
        
        this.chatMessages.appendChild(typingDiv);
        this.scrollToBottom();
    }
    
    // Remove typing indicator
    removeTypingIndicator() {
        const indicator = document.getElementById('typing-indicator');
        if (indicator) {
            indicator.remove();
        }
    }
    
    // Copy text to clipboard
    copyToClipboard(text) {
        navigator.clipboard.writeText(text).then(() => {
            this.showToast('Copied to clipboard!');
        }).catch(err => {
            console.error('Failed to copy text: ', err);
        });
    }
    
    // Handle file upload
    handleFileUpload(event) {
        const file = event.target.files[0];
        if (!file) return;
        
        // Check file type (only images)
        if (!file.type.match('image.*')) {
            this.showToast('Please select an image file');
            return;
        }
        
        // Check file size (max 5MB)
        if (file.size > 5 * 1024 * 1024) {
            this.showToast('Image size should be less than 5MB');
            return;
        }
        
        // In a real app, you would upload the file to your server here
        this.showToast(`Uploading ${file.name}...`);
        
        // For demo purposes, we'll just show a preview
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = document.createElement('img');
            img.src = e.target.result;
            img.style.maxWidth = '100%';
            img.style.maxHeight = '200px';
            img.style.borderRadius = '8px';
            img.style.marginTop = '8px';
            
            // Add image preview to chat
            this.addMessage('Image uploaded:', true);
            const lastMessage = this.chatMessages.lastChild;
            lastMessage.querySelector('.message-content').appendChild(img);
            
            // Scroll to bottom
            this.scrollToBottom();
        };
        reader.readAsDataURL(file);
        
        // Reset file input
        this.fileInput.value = '';
    }
    
    // Initialize voice recognition
    initializeVoiceRecognition() {
        if (!this.voiceButton || !('webkitSpeechRecognition' in window)) {
            if (this.voiceButton) {
                this.voiceButton.style.display = 'none';
            }
            return;
        }
        
        const recognition = new webkitSpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = true;
        
        recognition.onresult = (event) => {
            const transcript = Array.from(event.results)
                .map(result => result[0])
                .map(result => result.transcript)
                .join('');
                
            if (this.userInput) {
                this.userInput.value = transcript;
                this.userInput.dispatchEvent(new Event('input'));
            }
        };
        
        recognition.onerror = (event) => {
            console.error('Speech recognition error', event.error);
            if (this.voiceButton) {
                this.voiceButton.innerHTML = '<i class="fas fa-microphone"></i>';
                this.voiceButton.title = 'Voice Input';
            }
            this.isListening = false;
            
            if (event.error === 'not-allowed') {
                this.showToast('Please allow microphone access to use voice input.');
            }
        };
        
        recognition.onend = () => {
            if (this.isListening) {
                recognition.start();
            } else if (this.voiceButton) {
                this.voiceButton.innerHTML = '<i class="fas fa-microphone"></i>';
                this.voiceButton.title = 'Voice Input';
                if (this.userInput) {
                    this.userInput.placeholder = 'Message AI Assistant...';
                }
            }
        };
        
        this.voiceButton.addEventListener('click', () => {
            if (this.isListening) {
                recognition.stop();
                this.isListening = false;
            } else {
                try {
                    recognition.start();
                    this.isListening = true;
                    this.voiceButton.innerHTML = '<i class="fas fa-stop"></i>';
                    this.voiceButton.title = 'Stop Listening';
                    if (this.userInput) {
                        this.userInput.placeholder = 'Listening...';
                    }
                } catch (error) {
                    console.error('Error starting speech recognition:', error);
                    this.isListening = false;
                    this.voiceButton.innerHTML = '<i class="fas fa-microphone"></i>';
                    this.voiceButton.title = 'Voice Input';
                }
            }
        });
    }
    
    // Clear chat
    clearChat() {
        if (!this.chatMessages || !confirm('Are you sure you want to clear the chat?')) return;
        
        // Remove all messages
        while (this.chatMessages.firstChild) {
            this.chatMessages.removeChild(this.chatMessages.firstChild);
        }
        
        // Clear messages array
        this.messages = [];
        this.editingMessageId = null;
        
        // Add a welcome message
        this.addMessage('Hello! How can I assist you today?', false);
    }
    
    // Show toast notification
    showToast(message, duration = 3000) {
        // Create toast element if it doesn't exist
        let toast = document.getElementById('toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'toast';
            document.body.appendChild(toast);
        }
        
        // Set message and show
        toast.textContent = message;
        toast.classList.add('show');
        
        // Hide after duration
        setTimeout(() => {
            toast.classList.remove('show');
        }, duration);
    }
    
    // Scroll chat to bottom
    scrollToBottom() {
        if (this.chatMessages) {
            this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
        }
    }
    
    // Generate unique ID
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new ChatApp();
});
