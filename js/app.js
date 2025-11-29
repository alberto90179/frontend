// Aplicación principal de la Biblioteca Digital
class BibliotecaApp {
    constructor() {
        this.user = null;
        this.init();
    }

    init() {
        this.checkAuthentication();
        this.setupEventListeners();
        this.loadUserData();
    }

    // Verificar autenticación
    checkAuthentication() {
        const token = localStorage.getItem('accessToken');
        const userData = localStorage.getItem('user');
        
        if (token && userData) {
            this.user = JSON.parse(userData);
            this.updateUIForAuth();
        } else {
            this.updateUIForGuest();
        }
    }

    // Actualizar UI para usuario autenticado
    updateUIForAuth() {
        const authElements = document.querySelectorAll('.auth-only');
        const guestElements = document.querySelectorAll('.guest-only');
        
        authElements.forEach(el => el.style.display = 'block');
        guestElements.forEach(el => el.style.display = 'none');
        
        // Actualizar información del usuario
        const userNav = document.getElementById('userNav');
        const userName = document.getElementById('userName');
        
        if (userName && this.user) {
            userName.textContent = this.user.nombre;
        }
        
        if (userNav && this.user) {
            userNav.innerHTML = `
                <div class="dropdown">
                    <button class="btn btn-outline-light dropdown-toggle" type="button" 
                            data-bs-toggle="dropdown">
                        <i class="fas fa-user"></i> ${this.user.nombre}
                    </button>
                    <ul class="dropdown-menu">
                        <li><a class="dropdown-item" href="dashboard.html">
                            <i class="fas fa-tachometer-alt"></i> Dashboard
                        </a></li>
                        <li><a class="dropdown-item" href="perfil.html">
                            <i class="fas fa-user-edit"></i> Mi Perfil
                        </a></li>
                        <li><hr class="dropdown-divider"></li>
                        <li><a class="dropdown-item" href="#" onclick="app.logout()">
                            <i class="fas fa-sign-out-alt"></i> Cerrar Sesión
                        </a></li>
                    </ul>
                </div>
            `;
        }

        // Mostrar elementos de admin si corresponde
        if (this.user.rol === 'admin') {
            document.querySelectorAll('.admin-only').forEach(el => {
                el.style.display = 'block';
            });
        }
    }

    // Actualizar UI para invitado
    updateUIForGuest() {
        const authElements = document.querySelectorAll('.auth-only');
        const guestElements = document.querySelectorAll('.guest-only');
        
        authElements.forEach(el => el.style.display = 'none');
        guestElements.forEach(el => el.style.display = 'block');
    }

    // Configurar event listeners
    setupEventListeners() {
        // Logout
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.logout());
        }
    }

    // Cargar datos del usuario
    loadUserData() {
        if (!this.user) return;
        console.log('Usuario cargado:', this.user);
    }

    // Cerrar sesión
    logout() {
        const refreshToken = localStorage.getItem('refreshToken');
        
        // Llamar al endpoint de logout
        if (refreshToken) {
            fetch(`${API_BASE}/auth/logout`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ refreshToken })
            }).catch(console.error);
        }
        
        // Limpiar localStorage y redirigir
        localStorage.clear();
        window.location.href = 'index.html';
    }

    // Mostrar notificación
    showNotification(message, type = 'info') {
        // Crear contenedor de notificaciones si no existe
        let container = document.getElementById('notifications');
        if (!container) {
            container = document.createElement('div');
            container.id = 'notifications';
            container.style.position = 'fixed';
            container.style.top = '80px';
            container.style.right = '20px';
            container.style.zIndex = '1060';
            container.style.minWidth = '300px';
            document.body.appendChild(container);
        }
        
        const notification = document.createElement('div');
        notification.className = `alert alert-${type} alert-dismissible fade show`;
        notification.innerHTML = `
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;
        
        container.appendChild(notification);
        
        // Auto-remover después de 5 segundos
        setTimeout(() => {
            if (notification.parentNode) {
                notification.remove();
            }
        }, 5000);
    }

    // Mostrar loading
    showLoading(container) {
        const loadingHTML = `
            <div class="text-center py-4">
                <div class="loading-spinner"></div>
                <p class="text-muted mt-2">Cargando...</p>
            </div>
        `;
        if (container) {
            container.innerHTML = loadingHTML;
        }
    }

    // Manejar errores de API
    handleApiError(error) {
        console.error('API Error:', error);
        this.showNotification('Error de conexión con el servidor', 'danger');
    }
}

// Configuración de la API
const API_BASE = 'http://localhost:3000/api';

// Utilidades adicionales
const utils = {
    // Formatear fecha
    formatDate: (dateString) => {
        if (!dateString) return 'N/A';
        const options = { 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        };
        return new Date(dateString).toLocaleDateString('es-ES', options);
    },

    // Formatear fecha y hora
    formatDateTime: (dateString) => {
        if (!dateString) return 'N/A';
        const options = { 
            year: 'numeric', 
            month: 'short', 
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        };
        return new Date(dateString).toLocaleDateString('es-ES', options);
    },

    // Capitalizar texto
    capitalize: (text) => {
        return text ? text.charAt(0).toUpperCase() + text.slice(1).toLowerCase() : '';
    },

    // Debounce para búsquedas
    debounce: (func, wait) => {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    },

    // Validar email
    isValidEmail: (email) => {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return re.test(email);
    },

    // Escape HTML
    escapeHtml: (text) => {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
};

// Verificar autenticación al cargar páginas protegidas
function checkAuth() {
    const token = localStorage.getItem('accessToken');
    const user = localStorage.getItem('user');
    
    if (!token || !user) {
        window.location.href = 'login.html';
        return null;
    }
    
    return JSON.parse(user);
}

// Interceptor para manejar tokens expirados
async function apiCall(url, options = {}) {
    const token = localStorage.getItem('accessToken');
    
    let response = await fetch(url, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            ...options.headers
        }
    });
    
    // Si el token expiró, intentar refrescar
    if (response.status === 403) {
        const refreshToken = localStorage.getItem('refreshToken');
        
        if (refreshToken) {
            try {
                const refreshResponse = await fetch(`${API_BASE}/auth/refresh`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ refreshToken })
                });
                
                if (refreshResponse.ok) {
                    const data = await refreshResponse.json();
                    localStorage.setItem('accessToken', data.accessToken);
                    localStorage.setItem('refreshToken', data.refreshToken);
                    
                    // Reintentar la petición con el nuevo token
                    response = await fetch(url, {
                        ...options,
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${data.accessToken}`,
                            ...options.headers
                        }
                    });
                } else {
                    throw new Error('Token refresh failed');
                }
            } catch (error) {
                console.error('Error refreshing token:', error);
                app.logout();
                return response;
            }
        } else {
            app.logout();
        }
    }
    
    return response;
}

// Inicializar la aplicación
const app = new BibliotecaApp();

// Exportar para uso global
window.app = app;
window.utils = utils;
window.API_BASE = API_BASE;
window.checkAuth = checkAuth;
window.apiCall = apiCall;