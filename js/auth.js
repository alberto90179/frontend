// Configuración de la API
const API_BASE = 'http://localhost:3000/api';

// Elementos del DOM
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const registerBtn = document.getElementById('registerBtn');
const errorAlert = document.getElementById('errorAlert');
const registerError = document.getElementById('registerError');
const togglePassword = document.getElementById('togglePassword');

// Mostrar/ocultar contraseña
if (togglePassword) {
    togglePassword.addEventListener('click', function() {
        const passwordInput = document.getElementById('password');
        const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
        passwordInput.setAttribute('type', type);
        this.innerHTML = type === 'password' ? '<i class="fas fa-eye"></i>' : '<i class="fas fa-eye-slash"></i>';
    });
}

// Manejar login
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        
        try {
            const response = await fetch(`${API_BASE}/auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email, password })
            });
            
            const data = await response.json();
            
            if (response.ok) {
                // Guardar tokens y datos de usuario
                localStorage.setItem('accessToken', data.accessToken);
                localStorage.setItem('refreshToken', data.refreshToken);
                localStorage.setItem('user', JSON.stringify(data.usuario));
                
                // Redirigir al dashboard
                window.location.href = 'dashboard.html';
            } else {
                showError(data.error || 'Error en el login');
            }
        } catch (error) {
            showError('Error de conexión con el servidor');
        }
    });
}

// Manejar registro
if (registerBtn) {
    registerBtn.addEventListener('click', async () => {
        const nombre = document.getElementById('regNombre').value;
        const email = document.getElementById('regEmail').value;
        const password = document.getElementById('regPassword').value;
        const confirmPassword = document.getElementById('regConfirmPassword').value;
        
        // Validaciones básicas
        if (password !== confirmPassword) {
            showRegisterError('Las contraseñas no coinciden');
            return;
        }
        
        if (password.length < 8) {
            showRegisterError('La contraseña debe tener al menos 8 caracteres');
            return;
        }
        
        try {
            const response = await fetch(`${API_BASE}/auth/registro`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ 
                    nombre, 
                    email, 
                    password,
                    rol: 'usuario'
                })
            });
            
            const data = await response.json();
            
            if (response.ok) {
                // Cerrar modal y mostrar mensaje de éxito
                const modal = bootstrap.Modal.getInstance(document.getElementById('registerModal'));
                modal.hide();
                
                // Autologin después del registro
                localStorage.setItem('accessToken', data.accessToken);
                localStorage.setItem('refreshToken', data.refreshToken);
                localStorage.setItem('user', JSON.stringify(data.usuario));
                
                window.location.href = 'dashboard.html';
            } else {
                showRegisterError(data.error || 'Error en el registro');
            }
        } catch (error) {
            showRegisterError('Error de conexión con el servidor');
        }
    });
}

// Funciones de utilidad
function showError(message) {
    errorAlert.textContent = message;
    errorAlert.classList.remove('d-none');
    
    setTimeout(() => {
        errorAlert.classList.add('d-none');
    }, 5000);
}

function showRegisterError(message) {
    registerError.textContent = message;
    registerError.classList.remove('d-none');
}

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

// Cerrar sesión
function logout() {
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
    
    // Limpiar localStorage
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    
    // Redirigir al login
    window.location.href = 'login.html';
}

// Refrescar token
async function refreshToken() {
    const refreshToken = localStorage.getItem('refreshToken');
    
    if (!refreshToken) {
        logout();
        return false;
    }
    
    try {
        const response = await fetch(`${API_BASE}/auth/refresh`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ refreshToken })
        });
        
        if (response.ok) {
            const data = await response.json();
            localStorage.setItem('accessToken', data.accessToken);
            localStorage.setItem('refreshToken', data.refreshToken);
            return true;
        } else {
            logout();
            return false;
        }
    } catch (error) {
        console.error('Error refreshing token:', error);
        logout();
        return false;
    }
}

// Interceptor para manejar tokens expirados
async function apiCall(url, options = {}) {
    let response = await fetch(url, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('accessToken')}`,
            ...options.headers
        }
    });
    
    // Si el token expiró, intentar refrescar
    if (response.status === 403) {
        const refreshed = await refreshToken();
        if (refreshed) {
            // Reintentar la petición con el nuevo token
            response = await fetch(url, {
                ...options,
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('accessToken')}`,
                    ...options.headers
                }
            });
        }
    }
    
    return response;
}