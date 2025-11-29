// Gestión del perfil de usuario
class PerfilManager {
    constructor() {
        this.user = null;
        this.isEditing = false;
        this.originalData = {};
        this.init();
    }

    async init() {
        this.user = checkAuth();
        if (!this.user) return;

        this.setupEventListeners();
        await this.loadUserProfile();
        this.updateUIForAuth();
        this.setupPasswordStrength();
    }

    // Configurar event listeners
    setupEventListeners() {
        // Toggle edición
        document.getElementById('toggleEditBtn').addEventListener('click', () => this.toggleEdit());

        // Cancelar edición
        document.getElementById('cancelEditBtn').addEventListener('click', () => this.cancelEdit());

        // Formularios
        document.getElementById('editProfileForm').addEventListener('submit', (e) => this.updateProfile(e));
        document.getElementById('changePasswordForm').addEventListener('submit', (e) => this.changePassword(e));
        document.getElementById('preferencesForm').addEventListener('submit', (e) => this.savePreferences(e));

        // Eliminar cuenta
        document.getElementById('confirmDelete').addEventListener('input', (e) => this.validateDeleteConfirmation(e));
        document.getElementById('confirmDeleteBtn').addEventListener('click', () => this.deleteAccount());

        // Validación de contraseña en tiempo real
        document.getElementById('newPassword').addEventListener('input', (e) => this.checkPasswordStrength(e.target.value));
    }

    // Cargar perfil del usuario
    async loadUserProfile() {
        try {
            // En una implementación real, esto vendría de la API
            // Por ahora usamos los datos del localStorage
            const userData = JSON.parse(localStorage.getItem('user'));
            
            if (userData) {
                this.user = userData;
                this.populateProfileData();
                this.loadUserStats();
            }

        } catch (error) {
            console.error('Error cargando perfil:', error);
            app.showNotification('Error cargando información del perfil', 'danger');
        }
    }

    // Poblar datos del perfil
    populateProfileData() {
        // Información básica
        document.getElementById('profileNombre').textContent = this.user.nombre;
        document.getElementById('profileEmail').textContent = this.user.email;
        document.getElementById('profileRol').textContent = this.user.rol === 'admin' ? 'Administrador' : 'Usuario';
        document.getElementById('profileEstado').textContent = 'Activo';

        // Formularios
        document.getElementById('editNombre').value = this.user.nombre;
        document.getElementById('editEmail').value = this.user.email;

        // Información de cuenta
        document.getElementById('infoFechaRegistro').textContent = 
            this.user.fechaRegistro ? utils.formatDateTime(this.user.fechaRegistro) : 'No disponible';
        document.getElementById('infoUltimoAcceso').textContent = 
            this.user.ultimoAcceso ? utils.formatDateTime(this.user.ultimoAcceso) : 'No disponible';
        document.getElementById('infoEstadoCuenta').textContent = 'Activa y verificada';

        // Guardar datos originales
        this.originalData = {
            nombre: this.user.nombre,
            email: this.user.email
        };
    }

    // Cargar estadísticas del usuario
    loadUserStats() {
        // Datos simulados - en una implementación real vendrían de la API
        document.getElementById('statsPrestamosActivos').textContent = '2';
        document.getElementById('statsTotalPrestamos').textContent = '15';
        document.getElementById('statsMultas').textContent = '$0';
    }

    // Alternar modo edición
    toggleEdit() {
        this.isEditing = !this.isEditing;
        const form = document.getElementById('editProfileForm');
        const inputs = form.querySelectorAll('input');
        const actions = document.getElementById('profileFormActions');
        const toggleBtn = document.getElementById('toggleEditBtn');

        if (this.isEditing) {
            // Habilitar edición
            inputs.forEach(input => input.disabled = false);
            actions.style.display = 'block';
            toggleBtn.innerHTML = '<i class="fas fa-times"></i> Cancelar Edición';
            toggleBtn.className = 'btn btn-secondary';
        } else {
            // Deshabilitar edición
            this.cancelEdit();
        }
    }

    // Cancelar edición
    cancelEdit() {
        this.isEditing = false;
        const form = document.getElementById('editProfileForm');
        const inputs = form.querySelectorAll('input');
        const actions = document.getElementById('profileFormActions');
        const toggleBtn = document.getElementById('toggleEditBtn');

        // Restaurar valores originales
        document.getElementById('editNombre').value = this.originalData.nombre;
        document.getElementById('editEmail').value = this.originalData.email;

        // Deshabilitar inputs
        inputs.forEach(input => input.disabled = true);
        actions.style.display = 'none';
        toggleBtn.innerHTML = '<i class="fas fa-edit"></i> Editar Perfil';
        toggleBtn.className = 'btn btn-outline-primary';

        // Ocultar mensajes de error
        this.hideMessages();
    }

    // Actualizar perfil
    async updateProfile(e) {
        e.preventDefault();

        const nombre = document.getElementById('editNombre').value.trim();
        const email = document.getElementById('editEmail').value.trim();
        const errorElement = document.getElementById('profileError');
        const successElement = document.getElementById('profileSuccess');

        // Validaciones
        if (!nombre || !email) {
            this.showError('Todos los campos son requeridos');
            return;
        }

        if (!this.isValidEmail(email)) {
            this.showError('Por favor ingresa un email válido');
            return;
        }

        try {
            // Simular actualización - en una implementación real sería una llamada a la API
            const updateData = {
                nombre: nombre,
                email: email
            };

            // Aquí iría la llamada a la API
            // const response = await apiCall(`${API_BASE}/usuarios/perfil`, {
            //     method: 'PUT',
            //     body: JSON.stringify(updateData)
            // });

            // Simular éxito
            this.user.nombre = nombre;
            this.user.email = email;

            // Actualizar localStorage
            localStorage.setItem('user', JSON.stringify(this.user));

            // Actualizar UI
            this.populateProfileData();
            this.toggleEdit(); // Salir del modo edición

            // Mostrar éxito
            this.showSuccess('Perfil actualizado exitosamente');

            // Actualizar nombre en navbar
            document.getElementById('userName').textContent = nombre;

        } catch (error) {
            console.error('Error actualizando perfil:', error);
            this.showError('Error actualizando el perfil');
        }
    }

    // Cambiar contraseña
    async changePassword(e) {
        e.preventDefault();

        const currentPassword = document.getElementById('currentPassword').value;
        const newPassword = document.getElementById('newPassword').value;
        const confirmNewPassword = document.getElementById('confirmNewPassword').value;
        const errorElement = document.getElementById('passwordError');
        const successElement = document.getElementById('passwordSuccess');

        // Validaciones
        if (!currentPassword || !newPassword || !confirmNewPassword) {
            this.showPasswordError('Todos los campos son requeridos');
            return;
        }

        if (newPassword !== confirmNewPassword) {
            this.showPasswordError('Las contraseñas no coinciden');
            return;
        }

        if (newPassword.length < 8) {
            this.showPasswordError('La contraseña debe tener al menos 8 caracteres');
            return;
        }

        if (!this.isStrongPassword(newPassword)) {
            this.showPasswordError('La contraseña debe contener mayúsculas, minúsculas, números y símbolos');
            return;
        }

        try {
            // Simular cambio de contraseña - en una implementación real sería una llamada a la API
            const passwordData = {
                currentPassword: currentPassword,
                newPassword: newPassword
            };

            // Aquí iría la llamada a la API
            // const response = await apiCall(`${API_BASE}/usuarios/cambiar-password`, {
            //     method: 'PUT',
            //     body: JSON.stringify(passwordData)
            // });

            // Simular éxito
            this.showPasswordSuccess('Contraseña cambiada exitosamente');

            // Limpiar formulario
            document.getElementById('changePasswordForm').reset();
            this.resetPasswordStrength();

        } catch (error) {
            console.error('Error cambiando contraseña:', error);
            this.showPasswordError('Error cambiando la contraseña');
        }
    }

    // Guardar preferencias
    async savePreferences(e) {
        e.preventDefault();

        const preferences = {
            categorias: this.getSelectedCategories(),
            notificaciones: document.getElementById('prefNotificaciones').value,
            newsletter: document.getElementById('prefNewsletter').checked
        };

        try {
            // Simular guardado - en una implementación real sería una llamada a la API
            localStorage.setItem('userPreferences', JSON.stringify(preferences));

            this.showPreferencesSuccess('Preferencias guardadas exitosamente');

        } catch (error) {
            console.error('Error guardando preferencias:', error);
            app.showNotification('Error guardando preferencias', 'danger');
        }
    }

    // Eliminar cuenta
    async deleteAccount() {
        const confirmText = document.getElementById('confirmDelete').value;

        if (confirmText !== 'ELIMINAR CUENTA') {
            this.showError('Texto de confirmación incorrecto');
            return;
        }

        if (!confirm('¿Estás absolutamente seguro de que deseas eliminar tu cuenta? Esta acción NO se puede deshacer.')) {
            return;
        }

        try {
            // Simular eliminación - en una implementación real sería una llamada a la API
            // const response = await apiCall(`${API_BASE}/usuarios/cuenta`, {
            //     method: 'DELETE'
            // });

            // Cerrar modal
            const modal = bootstrap.Modal.getInstance(document.getElementById('deleteAccountModal'));
            modal.hide();

            // Cerrar sesión y redirigir
            app.logout();

        } catch (error) {
            console.error('Error eliminando cuenta:', error);
            app.showNotification('Error eliminando la cuenta', 'danger');
        }
    }

    // Validar confirmación de eliminación
    validateDeleteConfirmation(e) {
        const confirmText = e.target.value;
        const deleteBtn = document.getElementById('confirmDeleteBtn');
        deleteBtn.disabled = confirmText !== 'ELIMINAR CUENTA';
    }

    // Configurar medidor de fuerza de contraseña
    setupPasswordStrength() {
        const passwordInput = document.getElementById('newPassword');
        passwordInput.addEventListener('input', (e) => {
            this.checkPasswordStrength(e.target.value);
        });
    }

    // Verificar fuerza de contraseña
    checkPasswordStrength(password) {
        const strengthBar = document.getElementById('passwordStrengthBar');
        const strengthText = document.getElementById('passwordStrengthText');

        let strength = 0;
        let feedback = '';

        // Longitud
        if (password.length >= 8) strength += 25;
        if (password.length >= 12) strength += 10;

        // Complejidad
        if (/[a-z]/.test(password)) strength += 15;
        if (/[A-Z]/.test(password)) strength += 15;
        if (/[0-9]/.test(password)) strength += 15;
        if (/[^a-zA-Z0-9]/.test(password)) strength += 20;

        // Limitar a 100%
        strength = Math.min(strength, 100);

        // Actualizar barra y texto
        strengthBar.style.width = `${strength}%`;

        if (strength < 40) {
            strengthBar.className = 'progress-bar bg-danger';
            feedback = 'Débil';
        } else if (strength < 70) {
            strengthBar.className = 'progress-bar bg-warning';
            feedback = 'Moderada';
        } else {
            strengthBar.className = 'progress-bar bg-success';
            feedback = 'Fuerte';
        }

        strengthText.textContent = `Seguridad: ${feedback}`;
    }

    // Resetear medidor de fuerza
    resetPasswordStrength() {
        const strengthBar = document.getElementById('passwordStrengthBar');
        const strengthText = document.getElementById('passwordStrengthText');

        strengthBar.style.width = '0%';
        strengthBar.className = 'progress-bar';
        strengthText.textContent = 'Seguridad de la contraseña';
    }

    // Obtener categorías seleccionadas
    getSelectedCategories() {
        const categories = [
            'prefLiteratura', 'prefCienciaFiccion', 'prefFantasia',
            'prefMisterio', 'prefHistoria', 'prefCiencia'
        ];

        return categories.filter(cat => document.getElementById(cat).checked);
    }

    // Mostrar mensaje de error
    showError(message) {
        const errorElement = document.getElementById('profileError');
        errorElement.textContent = message;
        errorElement.classList.remove('d-none');
        
        setTimeout(() => {
            errorElement.classList.add('d-none');
        }, 5000);
    }

    // Mostrar mensaje de éxito
    showSuccess(message) {
        const successElement = document.getElementById('profileSuccess');
        successElement.textContent = message;
        successElement.classList.remove('d-none');
        
        setTimeout(() => {
            successElement.classList.add('d-none');
        }, 5000);
    }

    // Mostrar error de contraseña
    showPasswordError(message) {
        const errorElement = document.getElementById('passwordError');
        errorElement.textContent = message;
        errorElement.classList.remove('d-none');
        
        setTimeout(() => {
            errorElement.classList.add('d-none');
        }, 5000);
    }

    // Mostrar éxito de contraseña
    showPasswordSuccess(message) {
        const successElement = document.getElementById('passwordSuccess');
        successElement.textContent = message;
        successElement.classList.remove('d-none');
        
        setTimeout(() => {
            successElement.classList.add('d-none');
        }, 5000);
    }

    // Mostrar éxito de preferencias
    showPreferencesSuccess(message) {
        const successElement = document.getElementById('preferencesSuccess');
        successElement.textContent = message;
        successElement.classList.remove('d-none');
        
        setTimeout(() => {
            successElement.classList.add('d-none');
        }, 5000);
    }

    // Ocultar todos los mensajes
    hideMessages() {
        const messages = document.querySelectorAll('.alert');
        messages.forEach(msg => msg.classList.add('d-none'));
    }

    // Validar email
    isValidEmail(email) {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return re.test(email);
    }

    // Validar contraseña fuerte
    isStrongPassword(password) {
        return password.length >= 8 &&
               /[a-z]/.test(password) &&
               /[A-Z]/.test(password) &&
               /[0-9]/.test(password) &&
               /[^a-zA-Z0-9]/.test(password);
    }

    // Actualizar UI para autenticación
    updateUIForAuth() {
        if (this.user.rol === 'admin') {
            document.querySelectorAll('.admin-only').forEach(el => {
                el.style.display = 'block';
            });
        }
    }
}

// Inicializar cuando la página cargue
let perfilManager;

document.addEventListener('DOMContentLoaded', () => {
    const user = checkAuth();
    if (user) {
        perfilManager = new PerfilManager();
    }
});