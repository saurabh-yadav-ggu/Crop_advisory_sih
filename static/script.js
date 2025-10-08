// Main application
class ChatApp {
    constructor() {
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
        
        // State
        this.messages = [];
        this.editingMessageId = null;
        this.isListening = false;
        this.recognition = null;
        
        // Initialize the app
        this.initializeEventListeners();
        this.initializeVoiceRecognition();
        
        // Auto-enable voice mode if requested via URL param
        try {
            const params = new URLSearchParams(window.location.search);
            // Optional system prompt override from URL
            this.systemPromptOverride = params.get('system_prompt') || '';
            if (params.get('voice') === '1') {
                // Slight delay to ensure UI is ready
                setTimeout(() => this.toggleVoiceRecognition(true), 300);
            }
        } catch {}
        
        // Auto-resize textarea
        if (this.userInput) {
            this.userInput.addEventListener('input', () => {
                this.userInput.style.height = 'auto';
                this.userInput.style.height = (this.userInput.scrollHeight) + 'px';
            });
            
            // Focus the input field on page load
            this.userInput.focus();
        }
    }
    
    // Initialize all event listeners
    initializeEventListeners() {
        // Menu toggle
        if (this.menuToggle) {
            this.menuToggle.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleSideMenu();
            });
        }
        if (this.menuToggleMobile) {
            this.menuToggleMobile.addEventListener('click', () => this.toggleSideMenu());
        }
        
        // Profile panel
        if (this.profileToggle) {
            this.profileToggle.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.toggleProfilePanel();
                return false;
            }, true); // Use capture phase
        }
        
        if (this.closeProfilePanel) {
            this.closeProfilePanel.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.toggleProfilePanel();
                return false;
            }, true); // Use capture phase
        }
        
        // Close profile panel when clicking outside
        this.outsideClickHandler = (e) => {
            if (this.profilePanel && this.profilePanel.classList.contains('open')) {
                const isClickInside = this.profilePanel.contains(e.target) || 
                                    this.profileToggle.contains(e.target);
                
                if (!isClickInside) {
                    this.toggleProfilePanel();
                }
            }
        };
        document.addEventListener('mousedown', this.outsideClickHandler);
        
        // Close with Escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.profilePanel && this.profilePanel.classList.contains('open')) {
                this.toggleProfilePanel();
            }
        });
        
        // Message input
        if (this.sendButton) {
            console.log('Setting up send button event listener');
            this.sendButton.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                this.sendMessage();
                return false;
            }, true); // Use capture phase to ensure we catch the event first
            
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
        
        // Clear chat
        if (this.clearChatButton) {
            this.clearChatButton.addEventListener('click', (e) => {
                e.stopPropagation();
                this.clearChat();
            });
        }
        
        // Voice input
        if (this.voiceButton) {
            this.voiceButton.addEventListener('click', (e) => {
                e.preventDefault();
                this.toggleVoiceRecognition();
            });
        }
    }
    
    // Initialize file upload
    initializeFileUpload() {
        if (this.imageUpload && this.fileInput) {
            this.imageUpload.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.fileInput.click();
                return false;
            });

            this.fileInput.addEventListener('change', (e) => {
                if (e.target.files.length > 0) {
                    // Instead of uploading immediately, we'll handle it in sendMessage
                    // so we can send both text and image together
                    if (this.sendButton) {
                        this.sendButton.click();
                    }
                }
            });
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
        this.profileToggle.classList.toggle('active', isOpen);
        
        // For mobile view
        if (window.innerWidth <= 992) {
            document.body.classList.toggle('profile-open', isOpen);
            document.documentElement.style.overflow = isOpen ? 'hidden' : '';
            
            // Add overlay for mobile
            let overlay = document.querySelector('.profile-overlay');
            if (isOpen && !overlay) {
                overlay = document.createElement('div');
                overlay.className = 'profile-overlay';
                overlay.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    this.toggleProfilePanel();
                    return false;
                }, true);
                document.body.appendChild(overlay);
            } else if (!isOpen && overlay) {
                overlay.remove();
            }
        }
    }
    
    // Send message with optional image
    async sendMessage() {
        console.log('sendMessage called');
        
        const message = this.userInput ? this.userInput.value.trim() : '';
        const imageFile = this.fileInput ? this.fileInput.files[0] : null;
        
        if (!message && !imageFile) {
            console.error('No message or image provided');
            return;
        }

        // Add user message to chat UI
        if (message) {
            this.addMessage('user', message);
        }

        // Show typing indicator
        const typingIndicator = this.showTypingIndicator();

        try {
            // Build payload
            const payload = {};
            if (message) payload.message = message;
            if (imageFile) {
                const imageData = await this.getBase64(imageFile);
                // Server expects base64 content (no data URL header)
                payload.image_data = imageData.split(',')[1];
            }
            // Prefer backend cookie-based system_prompt; optional include if present
            if (this.systemPromptOverride) {
                payload.system_prompt = this.systemPromptOverride;
            }

            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            typingIndicator.remove();
            if (!res.ok) throw new Error(data.error || 'Chat request failed');

            if (data.response) {
                this.addMessage('assistant', data.response);
                this.speak(data.response);
            }
        } catch (err) {
            typingIndicator.remove();
            this.addMessage('assistant', 'Error: ' + (err.message || 'Something went wrong'));
        }
    }
    
    // Convert file to base64
    getBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => resolve(reader.result);
            reader.onerror = error => reject(error);
        });
    }
    
    // Add a message to the chat
    addMessage(role, content, imageFilename = null) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${role}-message`;
        
        const messageContent = document.createElement('div');
        messageContent.className = 'message-content';
        
        // Add image if provided
        if (imageFilename) {
            const imageContainer = document.createElement('div');
            imageContainer.className = 'message-image-container';
            
            const img = document.createElement('img');
            img.src = `/static/uploads/${imageFilename}`;
            img.alt = 'Uploaded image';
            img.className = 'message-image';
            
            imageContainer.appendChild(img);
            messageContent.appendChild(imageContainer);
        }
        
        // Add text content if provided
        if (content) {
            const textContent = document.createElement('div');
            textContent.className = 'message-text';
            textContent.textContent = content;
            messageContent.appendChild(textContent);
        }
        
        messageDiv.appendChild(messageContent);
        this.chatMessages.appendChild(messageDiv);
        this.scrollToBottom();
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
        
        return typingDiv;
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
    
    // Speak text using Web Speech API (Text-to-Speech)
    speak(text, { lang = 'en-IN', rate = 1.0, pitch = 1.0, volume = 1.0 } = {}) {
        try {
            if (!('speechSynthesis' in window)) return;
            if (!text) return;
            // Stop any ongoing speech to avoid overlap
            window.speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(text);
            utter.lang = lang;
            utter.rate = rate;
            utter.pitch = pitch;
            utter.volume = volume;
            window.speechSynthesis.speak(utter);
        } catch (e) {
            console.warn('TTS failed:', e);
        }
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
        if ('webkitSpeechRecognition' in window) {
            this.recognition = new webkitSpeechRecognition();
            this.recognition.continuous = false;
            this.recognition.interimResults = false;
            
            this.recognition.onresult = (event) => {
                const transcript = event.results[0][0].transcript;
                this.userInput.value = transcript;
                this.userInput.dispatchEvent(new Event('input'));
                // Stop listening once we have a result
                this.toggleVoiceRecognition(false);
                // Auto-send the recognized text
                this.sendMessage();
            };
            
            this.recognition.onerror = (event) => {
                console.error('Speech recognition error', event.error);
                this.toggleVoiceRecognition(false);
            };
            
            this.recognition.onend = () => {
                if (this.isListening) {
                    this.recognition.start();
                }
            };
        } else {
            console.warn('Speech recognition not supported in this browser');
            this.voiceButton.style.display = 'none';
        }
    }
    
    // Toggle voice recognition
    toggleVoiceRecognition(start = null) {
        if (start === null) {
            this.isListening = !this.isListening;
        } else {
            this.isListening = start;
        }
        
        if (this.isListening) {
            try {
                this.recognition.start();
                this.voiceButton.classList.add('active');
                this.voiceButton.title = 'Stop listening';
                this.voiceButton.innerHTML = '<i class="fas fa-microphone-slash"></i>';
            } catch (e) {
                console.error('Error starting speech recognition:', e);
                this.isListening = false;
            }
        } else {
            this.recognition.stop();
            this.voiceButton.classList.remove('active');
            this.voiceButton.title = 'Voice input';
            this.voiceButton.innerHTML = '<i class="fas fa-microphone"></i>';
        }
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
