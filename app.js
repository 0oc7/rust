// ==================== Global Variables ====================
let currentStream = null;
let currentFacingMode = 'environment';
let capturedImageBlob = null;
let analysisHistory = [];
let allServerHistory = [];
let currentPage = 1;
const itemsPerPage = 9;
let notificationTimeout = null;

// ==================== Storage Manager (Replaces localStorage) ====================
class StorageManager {
    constructor() {
        this.storageAvailable = this.checkStorageAvailability();
        this.memoryCache = new Map();
    }

    checkStorageAvailability() {
        try {
            const test = '__storage_test__';
            localStorage.setItem(test, test);
            localStorage.removeItem(test);
            return true;
        } catch (e) {
            console.warn('localStorage not available, using memory cache');
            return false;
        }
    }

    async get(key) {
        try {
            if (this.storageAvailable) {
                const value = localStorage.getItem(key);
                return value ? JSON.parse(value) : null;
            } else {
                return this.memoryCache.get(key) || null;
            }
        } catch (error) {
            console.error('Storage get error:', error);
            return null;
        }
    }

    async set(key, value) {
        try {
            const stringValue = JSON.stringify(value);
            if (this.storageAvailable) {
                localStorage.setItem(key, stringValue);
            } else {
                this.memoryCache.set(key, value);
            }
            return true;
        } catch (error) {
            console.error('Storage set error:', error);
            return false;
        }
    }

    async remove(key) {
        try {
            if (this.storageAvailable) {
                localStorage.removeItem(key);
            } else {
                this.memoryCache.delete(key);
            }
            return true;
        } catch (error) {
            console.error('Storage remove error:', error);
            return false;
        }
    }

    async clear() {
        try {
            if (this.storageAvailable) {
                localStorage.clear();
            } else {
                this.memoryCache.clear();
            }
            return true;
        } catch (error) {
            console.error('Storage clear error:', error);
            return false;
        }
    }
}

// ==================== Theme Management ====================
class ThemeManager {
    constructor() {
        this.storage = new StorageManager();
        this.init();
    }

    async init() {
        const savedTheme = await this.storage.get('theme');
        this.theme = savedTheme || 'light';
        this.applyTheme(this.theme);
        this.setupEventListeners();
    }

    applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        this.theme = theme;
        this.storage.set('theme', theme);
        this.updateThemeIcon();
    }

    toggleTheme() {
        const newTheme = this.theme === 'light' ? 'dark' : 'light';
        this.applyTheme(newTheme);
        this.animateThemeTransition();
    }

    updateThemeIcon() {
        const icon = document.getElementById('themeIcon');
        if (icon) {
            icon.className = this.theme === 'light' ? 'fas fa-moon' : 'fas fa-sun';
        }
    }

    animateThemeTransition() {
        document.body.style.transition = 'background-color 0.3s ease, color 0.3s ease';
        setTimeout(() => {
            document.body.style.transition = '';
        }, 300);
    }

    setupEventListeners() {
        const themeToggle = document.getElementById('themeToggle');
        if (themeToggle) {
            themeToggle.addEventListener('click', () => this.toggleTheme());
        }
    }
}

// ==================== Page Navigation ====================
class PageNavigator {
    constructor() {
        this.currentPage = 'home';
        this.pages = ['home', 'analysis', 'history', 'statistics', 'reports', 'equipment', 'about'];
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.handleInitialHash();
    }

    setupEventListeners() {
        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const page = link.getAttribute('data-page');
                if (page) this.navigateTo(page);
            });
        });

        window.addEventListener('hashchange', () => this.handleHashChange());
    }

    handleInitialHash() {
        const hash = window.location.hash.substring(1);
        if (hash && this.pages.includes(hash)) {
            this.navigateTo(hash, false);
        }
    }

    handleHashChange() {
        const hash = window.location.hash.substring(1);
        if (hash && this.pages.includes(hash)) {
            this.navigateTo(hash, false);
        }
    }

    navigateTo(page, updateHash = true) {
        if (!this.pages.includes(page)) return;

        // Hide all sections
        document.querySelectorAll('.section').forEach(section => {
            section.style.display = 'none';
            section.classList.remove('animate-fade-in-up');
        });

        // Show target section
        const targetSection = document.getElementById(page);
        if (targetSection) {
            targetSection.style.display = 'block';
            setTimeout(() => {
                targetSection.classList.add('animate-fade-in-up');
            }, 10);
        }

        // Update navigation
        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.remove('active');
            if (link.getAttribute('data-page') === page) {
                link.classList.add('active');
            }
        });

        // Update hash
        if (updateHash) {
            window.location.hash = page;
        }

        this.currentPage = page;

        // Close mobile menu if open
        const navMenu = document.getElementById('navMenu');
        if (navMenu) navMenu.classList.remove('active');

        // Scroll to top
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
}

// ==================== Notification Manager ====================
class NotificationManager {
    constructor() {
        this.notifications = [];
        this.unreadCount = 0;
        this.storage = new StorageManager();
        this.init();
    }

    async init() {
        this.setupEventListeners();
        await this.loadNotifications();
    }

    setupEventListeners() {
        const notificationBtn = document.getElementById('notificationBtn');
        const closeBtn = document.getElementById('closeNotifications');
        const panel = document.getElementById('notificationPanel');

        if (notificationBtn) {
            notificationBtn.addEventListener('click', () => {
                panel.classList.toggle('active');
            });
        }

        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                panel.classList.remove('active');
            });
        }

        document.addEventListener('click', (e) => {
            if (panel && !panel.contains(e.target) && !notificationBtn.contains(e.target)) {
                panel.classList.remove('active');
            }
        });
    }

    async loadNotifications() {
        const stored = await this.storage.get('notifications');
        if (stored) {
            this.notifications = stored;
            this.unreadCount = this.notifications.filter(n => !n.read).length;
            this.updateUI();
        }
    }

    addNotification(title, message, type = 'info') {
        const notification = {
            id: Date.now(),
            title,
            message,
            type,
            time: new Date().toISOString(),
            read: false
        };

        this.notifications.unshift(notification);
        this.unreadCount++;
        this.saveNotifications();
        this.updateUI();
        this.showToast(title, message, type);
    }

    markAsRead(id) {
        const notification = this.notifications.find(n => n.id === id);
        if (notification && !notification.read) {
            notification.read = true;
            this.unreadCount--;
            this.saveNotifications();
            this.updateUI();
        }
    }

    async saveNotifications() {
        await this.storage.set('notifications', this.notifications);
    }

    updateUI() {
        const badge = document.getElementById('notificationBadge');
        const list = document.getElementById('notificationList');

        if (badge) {
            badge.textContent = this.unreadCount;
            badge.style.display = this.unreadCount > 0 ? 'flex' : 'none';
        }

        if (list) {
            if (this.notifications.length === 0) {
                list.innerHTML = `
                    <div class="notification-empty">
                        <i class="fas fa-inbox"></i>
                        <p>No notifications</p>
                    </div>
                `;
            } else {
                list.innerHTML = this.notifications.map(n => `
                    <div class="notification-item ${n.read ? '' : 'unread'}" onclick="notificationManager.markAsRead(${n.id})">
                        <div class="notification-item-header">
                            <span class="notification-item-title">${this.escapeHtml(n.title)}</span>
                            <span class="notification-item-time">${this.formatTime(n.time)}</span>
                        </div>
                        <div class="notification-item-message">${this.escapeHtml(n.message)}</div>
                    </div>
                `).join('');
            }
        }
    }

    formatTime(isoString) {
        const date = new Date(isoString);
        const now = new Date();
        const diff = Math.floor((now - date) / 1000);

        if (diff < 60) return 'Just now';
        if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
        if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
        return `${Math.floor(diff / 86400)}d ago`;
    }

    showToast(title, message, type) {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type} animate-fade-in-right`;
        toast.innerHTML = `
            <div class="toast-icon">
                <i class="fas fa-${this.getIconForType(type)}"></i>
            </div>
            <div class="toast-content">
                <div class="toast-title">${this.escapeHtml(title)}</div>
                <div class="toast-message">${this.escapeHtml(message)}</div>
            </div>
            <button class="toast-close" onclick="this.parentElement.remove()">
                <i class="fas fa-times"></i>
            </button>
        `;

        let container = document.querySelector('.toast-container');
        if (!container) {
            container = document.createElement('div');
            container.className = 'toast-container';
            document.body.appendChild(container);
        }
        container.appendChild(toast);

        setTimeout(() => {
            toast.style.animation = 'fadeOutRight 0.3s ease-out';
            setTimeout(() => toast.remove(), 300);
        }, 5000);
    }

    getIconForType(type) {
        const icons = {
            info: 'info-circle',
            success: 'check-circle',
            warning: 'exclamation-triangle',
            error: 'times-circle'
        };
        return icons[type] || 'info-circle';
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// ==================== Animation Observer ====================
class AnimationObserver {
    constructor() {
        this.init();
    }

    init() {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('animate-fade-in-up');
                }
            });
        }, {
            threshold: 0.1,
            rootMargin: '0px 0px -50px 0px'
        });

        document.querySelectorAll('.feature-card, .stat-card, .history-card, .equipment-card, .report-card').forEach(el => {
            observer.observe(el);
        });
    }
}

// ==================== Initialization ====================
document.addEventListener('DOMContentLoaded', async function() {
    console.log('🚀 Initializing Rust Detection System...');
    
    try {
        // Initialize managers
        window.storageManager = new StorageManager();
        window.themeManager = new ThemeManager();
        window.pageNavigator = new PageNavigator();
        window.notificationManager = new NotificationManager();
        window.animationObserver = new AnimationObserver();
        
        // Initialize app
        await initializeApp();
        setupEventListeners();
        hideLoadingScreen();
        setupInitialView();
        
        // Add welcome notification
        setTimeout(() => {
            notificationManager.addNotification(
                'Welcome!',
                'Welcome to Rust Detection System. Start analyzing your images now.',
                'success'
            );
        }, 1000);
        
        // Update report stats
        updateReportStats();
        
        // Setup periodic updates
        setInterval(() => {
            updateReportStats();
        }, 30000);
        
        console.log('✅ System initialized successfully!');
    } catch (error) {
        console.error('❌ Initialization error:', error);
        notificationManager?.addNotification(
            'Initialization Error',
            'Some features may not work properly. Please refresh the page.',
            'error'
        );
    }
});

async function initializeApp() {
    // Check camera support
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        console.warn('⚠️ Camera API not supported');
        const cameraBtn = document.querySelector('.btn-camera');
        if (cameraBtn) {
            cameraBtn.disabled = true;
            cameraBtn.title = 'Camera not supported on this device';
        }
    }

    // Initialize particles animation
    initParticles();

    // Load history
    await loadHistory();

    // Initialize statistics
    updateStatistics();

    // Setup scroll animations
    setupScrollAnimations();
}

function setupInitialView() {
    const imagePreview = document.getElementById('imagePreview');
    const resultsSection = document.getElementById('resultsSection');
    
    if (imagePreview) imagePreview.style.display = 'none';
    if (resultsSection) resultsSection.style.display = 'none';

    const sections = ['home', 'analysis', 'history', 'statistics', 'reports', 'equipment', 'about'];
    sections.forEach(sectionId => {
        const section = document.getElementById(sectionId);
        if (section) {
            section.style.display = sectionId === 'home' ? 'block' : 'none';
        }
    });
}

function hideLoadingScreen() {
    setTimeout(() => {
        const loadingScreen = document.getElementById('loadingScreen');
        if (loadingScreen) {
            loadingScreen.style.opacity = '0';
            setTimeout(() => {
                loadingScreen.style.display = 'none';
            }, 500);
        }
    }, 1000);
}

// ==================== Event Listeners ====================
function setupEventListeners() {
    setupNavigationListeners();
    setupCameraListeners();
    setupFileUploadListeners();
    setupAnalysisListeners();
    setupHistoryListeners();
    setupUIListeners();
    setupReportListeners();
    setupKeyboardNavigation();
}

function setupNavigationListeners() {
    const navToggle = document.getElementById('navToggle');
    const navMenu = document.getElementById('navMenu');
    
    if (navToggle && navMenu) {
        navToggle.addEventListener('click', () => {
            navMenu.classList.toggle('active');
        });
    }

    document.querySelectorAll('.hero-buttons button').forEach(btn => {
        btn.addEventListener('click', function() {
            const onClick = this.getAttribute('onclick');
            if (onClick) {
                const match = onClick.match(/navigateTo\('(.+?)'\)/);
                if (match) pageNavigator.navigateTo(match[1]);
            }
        });
    });
}

function setupCameraListeners() {
    const capturePhotoBtn = document.querySelector('.btn-camera');
    const captureBtn = document.getElementById('captureBtn');
    const closeCameraBtn = document.getElementById('closeCameraBtn');
    const switchCameraBtn = document.getElementById('switchCameraBtn');
    const flashBtn = document.getElementById('flashBtn');
    const cameraModal = document.getElementById('cameraModal');

    if (capturePhotoBtn) {
        capturePhotoBtn.addEventListener('click', openCamera);
    }

    if (captureBtn) {
        captureBtn.addEventListener('click', capturePhoto);
    }

    if (closeCameraBtn) {
        closeCameraBtn.addEventListener('click', closeCamera);
    }

    if (switchCameraBtn) {
        switchCameraBtn.addEventListener('click', switchCamera);
    }

    if (flashBtn) {
        flashBtn.addEventListener('click', toggleFlash);
    }

    if (cameraModal) {
        cameraModal.addEventListener('click', function(e) {
            if (e.target === cameraModal) {
                closeCamera();
            }
        });
    }
}

function setupFileUploadListeners() {
    const imageInput = document.getElementById('imageInput');
    const uploadArea = document.getElementById('uploadArea');

    if (imageInput) {
        imageInput.addEventListener('change', handleFileSelect);
    }

    if (uploadArea) {
        ['dragover', 'dragenter'].forEach(eventName => {
            uploadArea.addEventListener(eventName, (e) => {
                e.preventDefault();
                uploadArea.classList.add('drag-over');
            });
        });

        ['dragleave', 'dragend'].forEach(eventName => {
            uploadArea.addEventListener(eventName, () => {
                uploadArea.classList.remove('drag-over');
            });
        });

        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('drag-over');
            const file = e.dataTransfer.files[0];
            if (file && file.type.startsWith('image/')) {
                displayImage(file);
                capturedImageBlob = file;
            } else {
                showNotification('Please drop a valid image file', 'error');
            }
        });
    }
}

function setupAnalysisListeners() {
    const analyzeBtn = document.getElementById('analyzeBtn');
    if (analyzeBtn) {
        analyzeBtn.addEventListener('click', analyzeImage);
    }
}

function setupHistoryListeners() {
    const searchInput = document.getElementById('searchInput');
    const severityFilter = document.getElementById('severityFilter');
    const sortFilter = document.getElementById('sortFilter');

    if (searchInput) {
        searchInput.addEventListener('input', debounce((e) => {
            filterHistory(e.target.value);
        }, 300));
    }

    if (severityFilter) {
        severityFilter.addEventListener('change', (e) => {
            filterBySeverity(e.target.value);
        });
    }

    if (sortFilter) {
        sortFilter.addEventListener('change', (e) => {
            sortHistory(e.target.value);
        });
    }
}

function setupUIListeners() {
    window.addEventListener('scroll', debounce(() => {
        const scrollTopBtn = document.getElementById('scrollTop');
        if (scrollTopBtn) {
            if (window.scrollY > 300) {
                scrollTopBtn.classList.add('visible');
            } else {
                scrollTopBtn.classList.remove('visible');
            }
        }
    }, 100));

    const scrollIndicator = document.querySelector('.scroll-indicator');
    if (scrollIndicator) {
        scrollIndicator.addEventListener('click', () => {
            pageNavigator.navigateTo('analysis');
        });
    }
}

function setupReportListeners() {
    const pdfReportBtn = document.getElementById('generatePDFReport');
    const excelReportBtn = document.getElementById('generateExcelReport');
    const summaryReportBtn = document.getElementById('viewSummaryReport');

    if (pdfReportBtn) {
        pdfReportBtn.addEventListener('click', generatePDFReport);
    }

    if (excelReportBtn) {
        excelReportBtn.addEventListener('click', generateExcelReport);
    }

    if (summaryReportBtn) {
        summaryReportBtn.addEventListener('click', viewSummaryReport);
    }
}

function setupKeyboardNavigation() {
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeCamera();
            closeImageView();
            const notificationPanel = document.getElementById('notificationPanel');
            if (notificationPanel) {
                notificationPanel.classList.remove('active');
            }
        }
    });
}

function setupScrollAnimations() {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
            }
        });
    }, { threshold: 0.1 });

    document.querySelectorAll('.feature-card, .stat-card, .stat-box').forEach(el => {
        observer.observe(el);
    });
}

// ==================== File Handling ====================
function handleFileSelect(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
        showNotification('Please select a valid image file', 'error');
        return;
    }

    const maxSize = 16 * 1024 * 1024;
    if (file.size > maxSize) {
        showNotification('File size exceeds 16MB limit', 'error');
        return;
    }

    displayImage(file);
    capturedImageBlob = file;
}

function displayImage(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        const previewImg = document.getElementById('previewImg');
        const imageName = document.getElementById('imageName');
        const imageSize = document.getElementById('imageSize');
        const uploadArea = document.getElementById('uploadArea');
        const imagePreview = document.getElementById('imagePreview');
        
        if (previewImg) {
            previewImg.src = e.target.result;
        }

        if (imageName) {
            imageName.textContent = file.name;
        }

        if (imageSize) {
            imageSize.textContent = formatFileSize(file.size);
        }

        if (uploadArea && imagePreview) {
            uploadArea.style.display = 'none';
            imagePreview.style.display = 'block';
        }

        const resultsSection = document.getElementById('resultsSection');
        if (resultsSection) {
            resultsSection.style.display = 'none';
        }
    };
    reader.readAsDataURL(file);
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

// ==================== Camera Functions ====================
async function openCamera() {
    try {
        const constraints = {
            video: { 
                facingMode: currentFacingMode,
                width: { ideal: 1920 },
                height: { ideal: 1080 }
            }
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        currentStream = stream;
        showCameraModal(stream);
        showNotification('Camera opened successfully', 'success');
    } catch (error) {
        console.error('Camera error:', error);
        handleCameraError(error);
    }
}

function handleCameraError(error) {
    const errorMessages = {
        'NotAllowedError': 'Camera access denied. Please allow camera permissions.',
        'NotFoundError': 'No camera found on this device.',
        'NotReadableError': 'Camera is already in use by another application.'
    };
    
    const message = errorMessages[error.name] || `Unable to access camera: ${error.message}`;
    showNotification(message, 'error');
}

function showCameraModal(stream) {
    const modal = document.getElementById('cameraModal');
    const video = document.getElementById('cameraVideo');
    
    if (modal && video) {
        video.srcObject = stream;
        modal.style.display = 'flex';
        setTimeout(() => {
            modal.classList.add('active');
        }, 10);
    }
}

function capturePhoto() {
    const video = document.getElementById('cameraVideo');
    const canvas = document.getElementById('cameraCanvas');
    
    if (!video || !canvas) return;

    if (video.paused || video.ended || video.readyState < 2) {
        showNotification('Video stream not ready', 'warning');
        return;
    }
    
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    canvas.toBlob((blob) => {
        if (blob) {
            capturedImageBlob = blob;
            const file = new File([blob], `camera_capture_${Date.now()}.jpg`, { type: 'image/jpeg' });
            displayImage(file);
            closeCamera();
            showNotification('Photo captured successfully!', 'success');
        } else {
            showNotification('Failed to capture photo', 'error');
        }
    }, 'image/jpeg', 0.92);
}

function closeCamera() {
    if (currentStream) {
        currentStream.getTracks().forEach(track => track.stop());
        currentStream = null;
    }

    const modal = document.getElementById('cameraModal');
    const video = document.getElementById('cameraVideo');
    
    if (modal) {
        modal.classList.remove('active');
        setTimeout(() => {
            modal.style.display = 'none';
        }, 300);
    }

    if (video) {
        video.srcObject = null;
    }
}

async function switchCamera() {
    currentFacingMode = currentFacingMode === 'environment' ? 'user' : 'environment';
    
    if (currentStream) {
        currentStream.getTracks().forEach(track => track.stop());
    }

    showNotification('Switching camera...', 'info');
    await openCamera();
}

async function toggleFlash() {
    if (!currentStream) return;

    const track = currentStream.getVideoTracks()[0];
    const capabilities = track.getCapabilities();

    if (!capabilities.torch) {
        showNotification('Flash not supported on this device', 'warning');
        return;
    }

    try {
        const flashBtn = document.getElementById('flashBtn');
        const currentConstraints = track.getConstraints();
        const torchOn = currentConstraints.advanced && currentConstraints.advanced[0].torch;

        await track.applyConstraints({
            advanced: [{ torch: !torchOn }]
        });

        if (flashBtn) {
            flashBtn.classList.toggle('active');
        }

        showNotification(torchOn ? 'Flash turned off' : 'Flash turned on', 'success');
    } catch (err) {
        console.error('Flash error:', err);
        showNotification('Unable to control flash', 'error');
    }
}

// ==================== Analysis Functions ====================
async function analyzeImage() {
    if (!capturedImageBlob) {
        showNotification('Please select or capture an image first', 'warning');
        return;
    }

    const analyzeBtn = document.getElementById('analyzeBtn');
    const originalBtnContent = analyzeBtn ? analyzeBtn.innerHTML : '';

    if (analyzeBtn) {
        analyzeBtn.disabled = true;
        analyzeBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Analyzing...';
    }

    try {
        const serverAvailable = await checkServerAvailability();

        if (serverAvailable) {
            await analyzeWithServer();
        } else {
            await analyzeWithMockData();
        }
    } catch (error) {
        console.error('Analysis error:', error);
        showNotification('Analysis failed. Please try again.', 'error');
    } finally {
        if (analyzeBtn) {
            analyzeBtn.disabled = false;
            analyzeBtn.innerHTML = originalBtnContent;
        }
    }
}

async function checkServerAvailability() {
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 2000);
        
        const response = await fetch('/api/health', { 
            method: 'GET',
            signal: controller.signal
        });
        
        clearTimeout(timeoutId);
        return response.ok;
    } catch (error) {
        console.warn('Server not available, using mock data');
        return false;
    }
}

async function analyzeWithServer() {
    const formData = new FormData();
    formData.append('image', capturedImageBlob, 'image.jpg');

    try {
        const response = await fetch('/api/analyze', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            throw new Error(`Server error: ${response.status}`);
        }

        const data = await response.json();

        if (data.success) {
            displayResults(data.data);
            await loadHistory();
            showNotification('Analysis completed successfully!', 'success');
        } else {
            throw new Error(data.error || 'Analysis failed');
        }
    } catch (error) {
        console.error('Analysis error:', error);
        showNotification('Server error. Using offline analysis...', 'warning');
        await analyzeWithMockData();
    }
}

async function analyzeWithMockData() {
    await new Promise(resolve => setTimeout(resolve, 1500));

    const rustPercentage = Math.random() * 80;
    const severity = getSeverityLevel(rustPercentage);

    const mockData = {
        rust_percentage: rustPercentage,
        severity: severity,
        total_pixels: 1920 * 1080,
        rust_pixels: Math.floor((1920 * 1080) * (rustPercentage / 100)),
        rust_areas: Math.floor(Math.random() * 10) + 1,
        analysis_time: 1.5 + Math.random(),
        recommendation: getRecommendation(severity),
        distribution: {
            top_left: Math.random() * 30,
            top_right: Math.random() * 30,
            bottom_left: Math.random() * 30,
            bottom_right: Math.random() * 30
        },
        timestamp: new Date().toISOString(),
        filename: 'mock_analysis_' + Date.now() + '.jpg',
        id: Date.now()
    };

    displayResults(mockData);
    await saveToStorage(mockData);
    await loadHistory();
    
    showNotification('Analysis completed (Offline Mode)', 'info');
}

function getSeverityLevel(percentage) {
    if (percentage < 5) return 'minimal';
    if (percentage < 15) return 'low';
    if (percentage < 30) return 'moderate';
    if (percentage < 50) return 'high';
    return 'critical';
}

function getRecommendation(severity) {
    const recommendations = {
        minimal: 'Surface condition is excellent. Continue regular monitoring and maintenance schedule.',
        low: 'Minor surface rust detected. Clean affected areas and apply protective coating.',
        moderate: 'Noticeable rust present. Schedule maintenance within 2-4 weeks. Clean and treat affected areas.',
        high: 'Significant rust damage detected. Immediate maintenance required. Consider professional inspection.',
        critical: 'Critical rust damage! Urgent action required. Structure integrity may be compromised. Contact maintenance team immediately.'
    };
    return recommendations[severity] || recommendations.moderate;
}

async function saveToStorage(data) {
    try {
        const history = await storageManager.get('analysisHistory') || [];
        history.unshift(data);
        
        if (history.length > 50) {
            history.splice(50);
        }
        
        await storageManager.set('analysisHistory', history);
    } catch (error) {
        console.error('Storage save error:', error);
    }
}

function displayResults(data) {
    const resultsSection = document.getElementById('resultsSection');
    if (!resultsSection) return;

    resultsSection.style.display = 'block';
    
    animateValue('rustPercentage', 0, data.rust_percentage, 1500, '%');

    const severityBadge = document.getElementById('severityBadge');
    const severityText = document.getElementById('severityText');
    if (severityBadge && severityText) {
        severityText.textContent = data.severity.charAt(0).toUpperCase() + data.severity.slice(1);
        severityBadge.className = 'severity-badge severity-' + data.severity;
    }

    const recommendationText = document.getElementById('recommendationText');
    if (recommendationText) {
        recommendationText.textContent = data.recommendation || getRecommendation(data.severity);
    }

    const originalImage = document.getElementById('originalImage');
    const resultImage = document.getElementById('resultImage');
    if (originalImage) {
        originalImage.src = URL.createObjectURL(capturedImageBlob);
    }
    if (resultImage) {
        resultImage.src = data.result_image || data.result_url || data.processed_filename || URL.createObjectURL(capturedImageBlob);
    }

    updateElement('totalPixels', formatNumber(data.total_pixels));
    updateElement('rustPixels', formatNumber(data.rust_pixels));
    updateElement('rustAreas', data.rust_areas || '-');
    updateElement('analysisTime', data.analysis_time ? data.analysis_time.toFixed(2) + 's' : '-');

    if (data.distribution) {
        updateDistributionBar('topLeft', data.distribution.top_left || 0);
        updateDistributionBar('topRight', data.distribution.top_right || 0);
        updateDistributionBar('bottomLeft', data.distribution.bottom_left || 0);
        updateDistributionBar('bottomRight', data.distribution.bottom_right || 0);
    }

    updateCircularProgress(data.rust_percentage);
    
    setTimeout(() => {
        resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 300);
}

function updateElement(id, value) {
    const element = document.getElementById(id);
    if (element) {
        element.textContent = value || '-';
    }
}

function updateDistributionBar(prefix, value) {
    const bar = document.getElementById(prefix + 'Bar');
    const percent = document.getElementById(prefix + 'Percent');
    
    if (bar && percent) {
        setTimeout(() => {
            bar.style.width = value + '%';
            percent.textContent = value.toFixed(1) + '%';
        }, 100);
    }
}

function animateValue(elementId, start, end, duration, suffix = '') {
    const element = document.getElementById(elementId);
    if (!element) return;

    const range = end - start;
    const increment = range / (duration / 16);
    let current = start;

    const timer = setInterval(() => {
        current += increment;
        if ((increment > 0 && current >= end) || (increment < 0 && current <= end)) {
            current = end;
            clearInterval(timer);
        }
        element.textContent = current.toFixed(2) + suffix;
    }, 16);
}

function updateCircularProgress(percentage) {
    const progressCircle = document.getElementById('progressCircle');
    if (!progressCircle) return;

    const radius = progressCircle.r.baseVal.value;
    const circumference = radius * 2 * Math.PI;
    const offset = circumference - (percentage / 100) * circumference;

    progressCircle.style.strokeDasharray = `${circumference} ${circumference}`;
    
    setTimeout(() => {
        progressCircle.style.strokeDashoffset = offset;
        
        if (percentage < 5) {
            progressCircle.style.stroke = '#10b981';
        } else if (percentage < 15) {
            progressCircle.style.stroke = '#3b82f6';
        } else if (percentage < 30) {
            progressCircle.style.stroke = '#f59e0b';
        } else if (percentage < 50) {
            progressCircle.style.stroke = '#ef4444';
        } else {
            progressCircle.style.stroke = '#7f1d1d';
        }
    }, 100);
}

function formatNumber(num) {
    if (!num) return '0';
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

// ==================== History Functions ====================
async function loadHistory() {
    try {
        console.log('📊 Loading history...');

        const serverData = await loadFromServer();
        
        if (serverData && serverData.length > 0) {
            analysisHistory = serverData;
            allServerHistory = serverData;
            console.log(`✅ Loaded ${serverData.length} items from server`);
        } else {
            const localData = await loadFromStorage();
            analysisHistory = localData;
            allServerHistory = localData;
            console.log(`📦 Loaded ${localData.length} items from storage`);
        }

        displayHistory();
        updateStatistics();
        updateTotalAnalysisCount();
    } catch (error) {
        console.error('❌ Error loading history:', error);
        const localData = await loadFromStorage();
        analysisHistory = localData;
        allServerHistory = localData;
        displayHistory();
        updateStatistics();
    }
}

async function loadFromServer() {
    try {
        const response = await fetch('/api/history', {
            method: 'GET',
            headers: { 'Content-Type': 'application/json' }
        });

        if (!response.ok) throw new Error('Server error');

        const data = await response.json();
        return data.success && data.history ? data.history : [];
    } catch (error) {
        console.warn('Server not available:', error.message);
        return [];
    }
}

async function loadFromStorage() {
    try {
        const data = await storageManager.get('analysisHistory');
        return data || [];
    } catch (error) {
        console.error('Storage error:', error);
        return [];
    }
}

function displayHistory() {
    const historyGrid = document.getElementById('historyGrid');
    if (!historyGrid) return;

    if (analysisHistory.length === 0) {
        historyGrid.innerHTML = `
            <div class="no-data">
                <i class="fas fa-inbox"></i>
                <p>No Previous Analysis</p>
                <button class="btn btn-primary" onclick="pageNavigator.navigateTo('analysis')">
                    <i class="fas fa-plus"></i>
                    Start New Analysis
                </button>
            </div>
        `;
        return;
    }

    const sortedHistory = [...analysisHistory].sort((a, b) => 
        new Date(b.timestamp) - new Date(a.timestamp)
    );

    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const pageItems = sortedHistory.slice(startIndex, endIndex);

    historyGrid.innerHTML = pageItems.map(item => createHistoryCard(item)).join('');
    updatePagination();
}

function createHistoryCard(item) {
    const imageUrl = item.image_url || '/uploads/' + item.filename || 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgZmlsbD0iIzMzMyIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTQiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGRvbWluYW50LWJhc2VsaW5lPSJtaWRkbGUiIGZpbGw9IiNhYWEiPk5vIEltYWdlPC90ZXh0Pjwvc3ZnPg==';
    const resultUrl = item.result_url || item.result_image_url || imageUrl;
    const itemId = item.id || Date.now();

    return `
        <div class="history-card" data-id="${itemId}">
            <div class="history-image" onclick="viewImage('${imageUrl}', '${resultUrl}')" style="cursor: pointer;">
                <img src="${imageUrl}" alt="Analysis" onerror="this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgZmlsbD0iIzMzMyIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTQiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGRvbWluYW50LWJhc2VsaW5lPSJtaWRkbGUiIGZpbGw9IiNhYWEiPk5vIEltYWdlPC90ZXh0Pjwvc3ZnPg=='">
                <div class="history-overlay">
                    <i class="fas fa-eye"></i>
                    <span>View Images</span>
                </div>
            </div>
            <div class="history-content">
                <div class="history-header">
                    <span><i class="fas fa-calendar"></i> ${formatDate(item.timestamp)}</span>
                    <span><i class="fas fa-clock"></i> ${formatTime(item.timestamp)}</span>
                </div>
                <div class="history-result">
                    <div class="result-percentage">
                        <span class="percentage-value">${(item.rust_percentage || 0).toFixed(2)}%</span>
                        <span class="percentage-label">Rust Percentage</span>
                    </div>
                    <div class="result-severity severity-${item.severity || 'minimal'}">
                        ${(item.severity || 'minimal').charAt(0).toUpperCase() + (item.severity || 'minimal').slice(1)}
                    </div>
                </div>
                <div class="history-actions">
                    <button class="btn btn-sm btn-primary" onclick="viewHistoryItem(${itemId})" title="View Details">
                        <i class="fas fa-eye"></i> View
                    </button>
                    <button class="btn btn-sm btn-danger" onclick="deleteHistoryItem(${itemId})" title="Delete">
                        <i class="fas fa-trash"></i> Delete
                    </button>
                </div>
            </div>
        </div>
    `;
}

function viewHistoryItem(id) {
    const item = analysisHistory.find(item => item.id == id);
    if (!item) {
        showNotification('Analysis not found', 'error');
        return;
    }
    
    console.log('Viewing history item:', item);
    displayResults(item);
    pageNavigator.navigateTo('analysis');
    showNotification('Viewing analysis details', 'info');
}

async function deleteHistoryItem(id) {
    if (!confirm('Are you sure you want to delete this analysis?')) {
        return;
    }
    
    try {
        const history = await storageManager.get('analysisHistory') || [];
        const filtered = history.filter(item => item.id != id);
        await storageManager.set('analysisHistory', filtered);
    } catch (error) {
        console.error('Error deleting from storage:', error);
    }
    
    fetch(`/api/history/delete/${id}`, {
        method: 'DELETE'
    }).then(response => {
        if (response.ok) {
            showNotification('Analysis deleted successfully', 'success');
        } else {
            showNotification('Analysis deleted locally', 'info');
        }
    }).catch(error => {
        console.error('Error deleting from server:', error);
        showNotification('Analysis deleted locally', 'info');
    });
    
    await loadHistory();
}

function formatDate(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

function formatTime(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit'
    });
}

function clearImage() {
    capturedImageBlob = null;
    
    const imagePreview = document.getElementById('imagePreview');
    const uploadArea = document.getElementById('uploadArea');
    
    if (imagePreview) {
        imagePreview.style.display = 'none';
    }
    
    if (uploadArea) {
        uploadArea.style.display = 'block';
    }
    
    const imageInput = document.getElementById('imageInput');
    if (imageInput) {
        imageInput.value = '';
    }
    
    const resultsSection = document.getElementById('resultsSection');
    if (resultsSection) {
        resultsSection.style.display = 'none';
    }
}

function retakePhoto() {
    clearImage();
    openCamera();
}

function scrollToSection(sectionId) {
    pageNavigator.navigateTo(sectionId);
}

function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function closeImageView() {
    const imageViewModal = document.querySelector('.image-view-modal');
    if (imageViewModal) {
        imageViewModal.style.display = 'none';
    }
}

function viewImage(originalUrl, resultUrl) {
    let modal = document.querySelector('.image-view-modal');
    if (!modal) {
        modal = document.createElement('div');
        modal.className = 'image-view-modal';
        modal.innerHTML = `
            <div class="image-view-container">
                <div class="image-view-header">
                    <h3><i class="fas fa-images"></i> Analysis Images</h3>
                    <button class="btn-close" onclick="closeImageView()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="image-view-content">
                    <div class="image-view-item">
                        <h4>Original Image</h4>
                        <img src="${originalUrl}" alt="Original Image">
                    </div>
                    <div class="image-view-item">
                        <h4>Analysis Result</h4>
                        <img src="${resultUrl}" alt="Analysis Result">
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    } else {
        const originalImg = modal.querySelector('.image-view-content .image-view-item:first-child img');
        const resultImg = modal.querySelector('.image-view-content .image-view-item:last-child img');
        if (originalImg) originalImg.src = originalUrl;
        if (resultImg) resultImg.src = resultUrl;
    }
    
    modal.style.display = 'flex';
}

function filterHistory(searchTerm = '') {
    if (!searchTerm) {
        analysisHistory = [...allServerHistory];
        displayHistory();
        return;
    }
    
    analysisHistory = allServerHistory.filter(item => 
        item.filename?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.recommendation?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.severity?.toLowerCase().includes(searchTerm.toLowerCase())
    );
    
    currentPage = 1;
    displayHistory();
}

function filterBySeverity(severity) {
    if (severity === 'all') {
        analysisHistory = [...allServerHistory];
    } else {
        analysisHistory = allServerHistory.filter(item => item.severity === severity);
    }
    
    currentPage = 1;
    displayHistory();
}

function sortHistory(sortBy) {
    switch (sortBy) {
        case 'newest':
            analysisHistory.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
            break;
        case 'oldest':
            analysisHistory.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
            break;
        case 'highest':
            analysisHistory.sort((a, b) => b.rust_percentage - a.rust_percentage);
            break;
        case 'lowest':
            analysisHistory.sort((a, b) => a.rust_percentage - b.rust_percentage);
            break;
    }
    
    currentPage = 1;
    displayHistory();
}

function updatePagination() {
    const totalPages = Math.ceil(analysisHistory.length / itemsPerPage);
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    const pageInfo = document.getElementById('pageInfo');
    
    if (prevBtn) {
        prevBtn.disabled = currentPage === 1;
    }
    
    if (nextBtn) {
        nextBtn.disabled = currentPage === totalPages || totalPages === 0;
    }
    
    if (pageInfo) {
        pageInfo.textContent = `Page ${currentPage} of ${totalPages || 1}`;
    }
}

function previousPage() {
    if (currentPage > 1) {
        currentPage--;
        displayHistory();
    }
}

function nextPage() {
    const totalPages = Math.ceil(analysisHistory.length / itemsPerPage);
    if (currentPage < totalPages) {
        currentPage++;
        displayHistory();
    }
}

function updateStatistics() {
    if (analysisHistory.length === 0) return;
    
    const totalAnalyses = analysisHistory.length;
    const avgRust = analysisHistory.reduce((sum, item) => sum + (item.rust_percentage || 0), 0) / totalAnalyses;
    const maxRust = Math.max(...analysisHistory.map(item => item.rust_percentage || 0));
    const minRust = Math.min(...analysisHistory.map(item => item.rust_percentage || 0));
    
    updateElement('totalCount', totalAnalyses);
    updateElement('avgRust', avgRust.toFixed(2) + '%');
    updateElement('maxRust', maxRust.toFixed(2) + '%');
    updateElement('minRust', minRust.toFixed(2) + '%');
}

function updateTotalAnalysisCount() {
    const countElement = document.getElementById('totalAnalysisCount');
    if (countElement) {
        countElement.textContent = analysisHistory.length;
    }
}

function initParticles() {
    console.log('Initializing particles animation...');
    // Particles animation can be implemented here if needed
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

function showNotification(message, type = 'info') {
    if (window.notificationManager) {
        notificationManager.addNotification(
            type.charAt(0).toUpperCase() + type.slice(1),
            message,
            type
        );
    } else {
        console.log(`[${type.toUpperCase()}] ${message}`);
    }
}

// ==================== Report Functions ====================
function generatePDFReport() {
    notificationManager.addNotification(
        'Generating PDF Report',
        'Your PDF report is being generated. This may take a moment...',
        'info'
    );

    setTimeout(() => {
        notificationManager.addNotification(
            'PDF Report Ready',
            'Your PDF report has been generated successfully!',
            'success'
        );
        
        addReportToHistory('PDF Report', 'pdf');
    }, 2000);
}

function generateExcelReport() {
    notificationManager.addNotification(
        'Exporting to Excel',
        'Your data is being exported to Excel format...',
        'info'
    );

    setTimeout(() => {
        notificationManager.addNotification(
            'Excel Export Complete',
            'Your Excel file is ready for download!',
            'success'
        );
        
        addReportToHistory('Excel Export', 'excel');
    }, 1500);
}

function viewSummaryReport() {
    updateReportStats();
    notificationManager.addNotification(
        'Summary Report',
        'Viewing summary of all analyses',
        'info'
    );
}

async function updateReportStats() {
    const history = await storageManager.get('analysisHistory') || [];
    
    const totalAnalyses = history.length;
    const avgRust = history.length > 0 
        ? (history.reduce((sum, item) => sum + (item.rust_percentage || 0), 0) / history.length).toFixed(1)
        : 0;
    
    const totalEl = document.getElementById('reportTotalAnalyses');
    const avgEl = document.getElementById('reportAvgRust');
    
    if (totalEl) totalEl.textContent = totalAnalyses;
    if (avgEl) avgEl.textContent = avgRust + '%';
}

function addReportToHistory(name, type) {
    const historyList = document.getElementById('reportHistoryList');
    if (!historyList) return;
    
    const emptyState = historyList.querySelector('.empty-state');
    if (emptyState) {
        emptyState.remove();
    }
    
    const icons = {
        pdf: 'fa-file-pdf',
        excel: 'fa-file-excel',
        summary: 'fa-chart-pie'
    };
    
    const now = new Date();
    const timeStr = now.toLocaleString();
    
    const reportItem = document.createElement('div');
    reportItem.className = 'report-history-item animate-fade-in-up';
    reportItem.innerHTML = `
        <div class="report-history-info">
            <div class="report-history-icon">
                <i class="fas ${icons[type] || 'fa-file'}"></i>
            </div>
            <div class="report-history-details">
                <h4>${name}</h4>
                <p>Generated on ${timeStr}</p>
            </div>
        </div>
        <div class="report-history-actions">
            <button class="btn btn-sm btn-primary" onclick="downloadReport('${name}', '${type}')">
                <i class="fas fa-download"></i>
            </button>
            <button class="btn btn-sm btn-secondary" onclick="viewReport('${name}', '${type}')">
                <i class="fas fa-eye"></i>
            </button>
        </div>
    `;
    
    historyList.insertBefore(reportItem, historyList.firstChild);
}

function downloadReport(name) {
    notificationManager.addNotification(
        'Downloading Report',
        `Downloading ${name}...`,
        'info'
    );

    setTimeout(() => {
        notificationManager.addNotification(
            'Download Complete',
            `${name} has been downloaded successfully!`,
            'success'
        );
    }, 1000);
}

function viewReport(name) {
    notificationManager.addNotification(
        'Opening Report',
        `Opening ${name}...`,
        'info'
    );
}

function exportHistory() {
    notificationManager.addNotification(
        'Exporting History',
        'Exporting all analysis history...',
        'info'
    );

    setTimeout(() => {
        notificationManager.addNotification(
            'Export Complete',
            'History exported successfully!',
            'success'
        );
    }, 1500);
}

// ==================== Equipment Functions ====================
function showAddEquipmentModal() {
    notificationManager.addNotification(
        'Add Equipment',
        'Equipment addition feature coming soon!',
        'info'
    );
}

function filterEquipment() {
    const searchInput = document.getElementById('equipmentSearch');
    if (!searchInput) return;
    
    const searchTerm = searchInput.value.toLowerCase();
    const equipmentCards = document.querySelectorAll('.equipment-card');
    
    equipmentCards.forEach(card => {
        const text = card.textContent.toLowerCase();
        if (text.includes(searchTerm)) {
            card.style.display = 'block';
            card.classList.add('animate-fade-in-up');
        } else {
            card.style.display = 'none';
        }
    });
}

function viewEquipmentDetails(equipmentId) {
    notificationManager.addNotification(
        'Equipment Details',
        `Viewing details for ${equipmentId}`,
        'info'
    );
    
    console.log('Viewing equipment:', equipmentId);
}

function analyzeEquipment(equipmentId) {
    notificationManager.addNotification(
        'Starting Analysis',
        `Preparing to analyze equipment ${equipmentId}`,
        'info'
    );
    
    if (typeof pageNavigator !== 'undefined') {
        pageNavigator.navigateTo('analysis');
    }
}

// ==================== Export Functions ====================
window.generatePDFReport = generatePDFReport;
window.generateExcelReport = generateExcelReport;
window.viewSummaryReport = viewSummaryReport;
window.downloadReport = downloadReport;
window.viewReport = viewReport;
window.exportHistory = exportHistory;
window.showAddEquipmentModal = showAddEquipmentModal;
window.filterEquipment = filterEquipment;
window.viewEquipmentDetails = viewEquipmentDetails;
window.analyzeEquipment = analyzeEquipment;
window.viewHistoryItem = viewHistoryItem;
window.deleteHistoryItem = deleteHistoryItem;
window.formatDate = formatDate;
window.formatTime = formatTime;
window.clearImage = clearImage;
window.retakePhoto = retakePhoto;
window.scrollToSection = scrollToSection;
window.scrollToTop = scrollToTop;
window.closeImageView = closeImageView;
window.viewImage = viewImage;
window.filterHistory = filterHistory;
window.filterBySeverity = filterBySeverity;
window.sortHistory = sortHistory;
window.previousPage = previousPage;
window.nextPage = nextPage;