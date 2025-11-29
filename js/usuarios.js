// Gestión de usuarios (solo para administradores)
class UsuariosManager {
    constructor() {
        this.usuarios = [];
        this.filtros = {
            search: '',
            rol: '',
            estado: '',
            page: 1,
            limit: 10
        };
        this.totalUsuarios = 0;
        this.totalPages = 0;
        this.user = null;
        this.init();
    }

    async init() {
        this.user = checkAuth();
        if (!this.user) return;

        // Verificar que sea administrador
        if (this.user.rol !== 'admin') {
            app.showNotification('No tienes permisos para acceder a esta página', 'danger');
            window.location.href = 'dashboard.html';
            return;
        }

        this.setupEventListeners();
        await this.loadUsuarios();
        this.updateStats();
    }

    // Configurar event listeners
    setupEventListeners() {
        // Búsqueda
        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.addEventListener('input', utils.debounce(() => {
                this.filtros.search = searchInput.value;
                this.filtros.page = 1;
                this.loadUsuarios();
            }, 500));
        }

        // Limpiar búsqueda
        const clearSearch = document.getElementById('clearSearch');
        if (clearSearch) {
            clearSearch.addEventListener('click', () => {
                document.getElementById('searchInput').value = '';
                this.filtros.search = '';
                this.loadUsuarios();
            });
        }

        // Filtros
        document.getElementById('roleFilter').addEventListener('change', (e) => {
            this.filtros.rol = e.target.value;
            this.filtros.page = 1;
            this.loadUsuarios();
        });

        document.getElementById('statusFilter').addEventListener('change', (e) => {
            this.filtros.estado = e.target.value;
            this.filtros.page = 1;
            this.loadUsuarios();
        });

        // Guardar usuario
        const guardarUsuarioBtn = document.getElementById('guardarUsuarioBtn');
        if (guardarUsuarioBtn) {
            guardarUsuarioBtn.addEventListener('click', () => this.guardarUsuario());
        }

        // Actualizar usuario
        const actualizarUsuarioBtn = document.getElementById('actualizarUsuarioBtn');
        if (actualizarUsuarioBtn) {
            actualizarUsuarioBtn.addEventListener('click', () => this.actualizarUsuario());
        }

        // Editar desde detalles
        const editarDesdeDetallesBtn = document.getElementById('editarDesdeDetallesBtn');
        if (editarDesdeDetallesBtn) {
            editarDesdeDetallesBtn.addEventListener('click', () => this.editarDesdeDetalles());
        }
    }

    // Cargar usuarios
    async loadUsuarios() {
        const loadingElement = document.getElementById('loadingUsers');
        const tableBody = document.getElementById('usuariosTableBody');
        const noUsersFound = document.getElementById('noUsersFound');

        loadingElement.style.display = 'block';
        tableBody.innerHTML = '';
        noUsersFound.style.display = 'none';

        try {
            const queryParams = new URLSearchParams({
                page: this.filtros.page,
                limit: this.filtros.limit,
                ...(this.filtros.search && { search: this.filtros.search }),
                ...(this.filtros.rol && { rol: this.filtros.rol }),
                ...(this.filtros.estado && { estado: this.filtros.estado })
            });

            const response = await apiCall(`${API_BASE}/usuarios?${queryParams}`);
            const data = await response.json();

            this.usuarios = data.usuarios || [];
            this.totalUsuarios = data.total || 0;
            this.totalPages = data.totalPages || 1;

            this.renderUsuarios();
            this.renderPagination();
            this.updateStats();

        } catch (error) {
            console.error('Error cargando usuarios:', error);
            app.showNotification('Error cargando la lista de usuarios', 'danger');
        } finally {
            loadingElement.style.display = 'none';
        }
    }

    // Renderizar usuarios en la tabla
    renderUsuarios() {
        const tableBody = document.getElementById('usuariosTableBody');
        const noUsersFound = document.getElementById('noUsersFound');

        if (this.usuarios.length === 0) {
            tableBody.innerHTML = '';
            noUsersFound.style.display = 'block';
            return;
        }

        noUsersFound.style.display = 'none';

        tableBody.innerHTML = this.usuarios.map(usuario => `
            <tr>
                <td>
                    <div class="d-flex align-items-center">
                        <div class="user-avatar me-3">
                            <i class="fas fa-user-circle text-muted"></i>
                        </div>
                        <div>
                            <strong>${this.escapeHtml(usuario.nombre)}</strong>
                            ${usuario._id === this.user.id ? '<span class="badge bg-primary ms-2">Tú</span>' : ''}
                        </div>
                    </div>
                </td>
                <td>${this.escapeHtml(usuario.email)}</td>
                <td>
                    <span class="badge ${usuario.rol === 'admin' ? 'bg-info' : 'bg-secondary'}">
                        ${usuario.rol === 'admin' ? 'Administrador' : 'Usuario'}
                    </span>
                </td>
                <td>
                    <span class="badge ${usuario.activo ? 'bg-success' : 'bg-danger'}">
                        ${usuario.activo ? 'Activo' : 'Inactivo'}
                    </span>
                </td>
                <td>${utils.formatDate(usuario.fechaRegistro)}</td>
                <td>${usuario.ultimoAcceso ? utils.formatDateTime(usuario.ultimoAcceso) : 'Nunca'}</td>
                <td>
                    <div class="btn-group btn-group-sm">
                        <button class="btn btn-outline-primary" 
                                onclick="usuariosManager.mostrarDetalles('${usuario._id}')"
                                title="Ver detalles">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button class="btn btn-outline-warning" 
                                onclick="usuariosManager.editarUsuario('${usuario._id}')"
                                ${usuario._id === this.user.id ? 'disabled title="No puedes editarte a ti mismo"' : 'title="Editar usuario"'}>
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn btn-outline-danger" 
                                onclick="usuariosManager.cambiarEstadoUsuario('${usuario._id}', ${!usuario.activo})"
                                ${usuario._id === this.user.id ? 'disabled title="No puedes desactivarte a ti mismo"' : 'title="' + (usuario.activo ? 'Desactivar' : 'Activar') + ' usuario"'}>
                            <i class="fas ${usuario.activo ? 'fa-user-slash' : 'fa-user-check'}"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `).join('');
    }

    // Renderizar paginación
    renderPagination() {
        const pagination = document.getElementById('pagination');
        
        if (this.totalPages <= 1) {
            pagination.innerHTML = '';
            return;
        }

        let paginationHTML = '';

        // Botón anterior
        paginationHTML += `
            <li class="page-item ${this.filtros.page === 1 ? 'disabled' : ''}">
                <a class="page-link" href="#" onclick="usuariosManager.changePage(${this.filtros.page - 1})">
                    <i class="fas fa-chevron-left"></i>
                </a>
            </li>
        `;

        // Páginas
        for (let i = 1; i <= this.totalPages; i++) {
            if (i === 1 || i === this.totalPages || (i >= this.filtros.page - 2 && i <= this.filtros.page + 2)) {
                paginationHTML += `
                    <li class="page-item ${i === this.filtros.page ? 'active' : ''}">
                        <a class="page-link" href="#" onclick="usuariosManager.changePage(${i})">${i}</a>
                    </li>
                `;
            } else if (i === this.filtros.page - 3 || i === this.filtros.page + 3) {
                paginationHTML += `<li class="page-item disabled"><span class="page-link">...</span></li>`;
            }
        }

        // Botón siguiente
        paginationHTML += `
            <li class="page-item ${this.filtros.page === this.totalPages ? 'disabled' : ''}">
                <a class="page-link" href="#" onclick="usuariosManager.changePage(${this.filtros.page + 1})">
                    <i class="fas fa-chevron-right"></i>
                </a>
            </li>
        `;

        pagination.innerHTML = paginationHTML;
    }

    // Cambiar página
    changePage(page) {
        if (page < 1 || page > this.totalPages) return;
        this.filtros.page = page;
        this.loadUsuarios();
        window.scrollTo(0, 0);
    }

    // Actualizar estadísticas
    updateStats() {
        // Actualizar texto del total
        const totalUsuariosText = document.getElementById('totalUsuariosText');
        if (totalUsuariosText) {
            let text = `${this.totalUsuarios} usuarios encontrados`;
            if (this.filtros.search || this.filtros.rol || this.filtros.estado) {
                text += ' (filtrados)';
            }
            totalUsuariosText.textContent = text;
        }

        // Calcular estadísticas (en una implementación real vendrían de la API)
        const usuariosActivos = this.usuarios.filter(u => u.activo).length;
        const totalAdmins = this.usuarios.filter(u => u.rol === 'admin').length;
        
        // Simular nuevos usuarios este mes
        const nuevosEsteMes = Math.floor(Math.random() * 5) + 1;

        document.getElementById('totalUsuarios').textContent = this.totalUsuarios;
        document.getElementById('usuariosActivos').textContent = usuariosActivos;
        document.getElementById('totalAdmins').textContent = totalAdmins;
        document.getElementById('nuevosEsteMes').textContent = nuevosEsteMes;
    }

    // Mostrar detalles del usuario
    async mostrarDetalles(usuarioId) {
        try {
            const response = await apiCall(`${API_BASE}/usuarios/${usuarioId}`);
            const usuario = await response.json();

            // Actualizar modal con datos del usuario
            document.getElementById('detallesNombre').textContent = usuario.nombre;
            document.getElementById('detallesEmail').textContent = usuario.email;
            document.getElementById('detallesId').textContent = usuario._id;
            document.getElementById('detallesFechaRegistro').textContent = utils.formatDateTime(usuario.fechaRegistro);
            document.getElementById('detallesUltimoAcceso').textContent = usuario.ultimoAcceso ? 
                utils.formatDateTime(usuario.ultimoAcceso) : 'Nunca';
            document.getElementById('detallesEstadoTexto').textContent = usuario.activo ? 'Activo' : 'Inactivo';

            // Actualizar badges
            const estadoBadge = document.getElementById('detallesEstado');
            const rolBadge = document.getElementById('detallesRol');
            
            estadoBadge.className = usuario.activo ? 'badge bg-success' : 'badge bg-danger';
            estadoBadge.textContent = usuario.activo ? 'Activo' : 'Inactivo';
            
            rolBadge.className = usuario.rol === 'admin' ? 'badge bg-info' : 'badge bg-secondary';
            rolBadge.textContent = usuario.rol === 'admin' ? 'Administrador' : 'Usuario';

            // Estadísticas de préstamos (simuladas por ahora)
            document.getElementById('detallesPrestamosActivos').textContent = Math.floor(Math.random() * 5);
            document.getElementById('detallesPrestamosTotales').textContent = Math.floor(Math.random() * 20) + 5;
            document.getElementById('detallesMultasPendientes').textContent = Math.floor(Math.random() * 3);

            // Guardar ID para edición
            document.getElementById('editarDesdeDetallesBtn').setAttribute('data-usuario-id', usuario._id);

            // Mostrar modal
            const modal = new bootstrap.Modal(document.getElementById('detallesUsuarioModal'));
            modal.show();

        } catch (error) {
            console.error('Error cargando detalles del usuario:', error);
            app.showNotification('Error cargando detalles del usuario', 'danger');
        }
    }

    // Guardar usuario nuevo
    async guardarUsuario() {
        const form = document.getElementById('agregarUsuarioForm');
        const errorElement = document.getElementById('formError');

        // Validación
        const nombre = document.getElementById('nombre').value.trim();
        const email = document.getElementById('email').value.trim();
        const password = document.getElementById('password').value;
        const confirmPassword = document.getElementById('confirmPassword').value;
        const rol = document.getElementById('rol').value;

        if (!nombre || !email || !password || !confirmPassword || !rol) {
            this.mostrarError('Todos los campos marcados con * son requeridos');
            return;
        }

        if (password !== confirmPassword) {
            this.mostrarError('Las contraseñas no coinciden');
            return;
        }

        if (password.length < 8) {
            this.mostrarError('La contraseña debe tener al menos 8 caracteres');
            return;
        }

        try {
            const usuarioData = {
                nombre: nombre,
                email: email,
                password: password,
                rol: rol
            };

            const response = await apiCall(`${API_BASE}/auth/registro`, {
                method: 'POST',
                body: JSON.stringify(usuarioData)
            });

            if (response.ok) {
                app.showNotification('Usuario creado exitosamente', 'success');
                
                // Cerrar modal y limpiar formulario
                const modal = bootstrap.Modal.getInstance(document.getElementById('agregarUsuarioModal'));
                modal.hide();
                form.reset();
                
                // Recargar usuarios
                await this.loadUsuarios();
            } else {
                const error = await response.json();
                this.mostrarError(error.error || 'Error creando usuario');
            }

        } catch (error) {
            console.error('Error creando usuario:', error);
            this.mostrarError('Error creando usuario');
        }
    }

    // Editar usuario
    async editarUsuario(usuarioId) {
        if (usuarioId === this.user.id) {
            app.showNotification('No puedes editarte a ti mismo desde esta página', 'warning');
            return;
        }

        try {
            const response = await apiCall(`${API_BASE}/usuarios/${usuarioId}`);
            const usuario = await response.json();

            // Llenar formulario de edición
            document.getElementById('editUsuarioId').value = usuario._id;
            document.getElementById('editNombre').value = usuario.nombre;
            document.getElementById('editEmail').value = usuario.email;
            document.getElementById('editRol').value = usuario.rol;
            document.getElementById('editActivo').checked = usuario.activo;

            // Limpiar campos de contraseña
            document.getElementById('nuevaPassword').value = '';
            document.getElementById('confirmNuevaPassword').value = '';

            // Mostrar modal
            const modal = new bootstrap.Modal(document.getElementById('editarUsuarioModal'));
            modal.show();

        } catch (error) {
            console.error('Error cargando datos del usuario:', error);
            app.showNotification('Error cargando datos del usuario', 'danger');
        }
    }

    // Actualizar usuario
    async actualizarUsuario() {
        const usuarioId = document.getElementById('editUsuarioId').value;
        const errorElement = document.getElementById('editFormError');

        // Validación
        const nombre = document.getElementById('editNombre').value.trim();
        const email = document.getElementById('editEmail').value.trim();
        const rol = document.getElementById('editRol').value;
        const activo = document.getElementById('editActivo').checked;
        const nuevaPassword = document.getElementById('nuevaPassword').value;
        const confirmNuevaPassword = document.getElementById('confirmNuevaPassword').value;

        if (!nombre || !email || !rol) {
            this.mostrarErrorEdit('Todos los campos marcados con * son requeridos');
            return;
        }

        if (nuevaPassword && nuevaPassword !== confirmNuevaPassword) {
            this.mostrarErrorEdit('Las contraseñas no coinciden');
            return;
        }

        if (nuevaPassword && nuevaPassword.length < 8) {
            this.mostrarErrorEdit('La contraseña debe tener al menos 8 caracteres');
            return;
        }

        try {
            const usuarioData = {
                nombre: nombre,
                email: email,
                rol: rol,
                activo: activo,
                ...(nuevaPassword && { password: nuevaPassword })
            };

            const response = await apiCall(`${API_BASE}/usuarios/${usuarioId}`, {
                method: 'PUT',
                body: JSON.stringify(usuarioData)
            });

            if (response.ok) {
                app.showNotification('Usuario actualizado exitosamente', 'success');
                
                // Cerrar modal
                const modal = bootstrap.Modal.getInstance(document.getElementById('editarUsuarioModal'));
                modal.hide();
                
                // Recargar usuarios
                await this.loadUsuarios();

                // Cerrar también modal de detalles si está abierto
                const detallesModal = bootstrap.Modal.getInstance(document.getElementById('detallesUsuarioModal'));
                if (detallesModal) {
                    detallesModal.hide();
                }
            } else {
                const error = await response.json();
                this.mostrarErrorEdit(error.error || 'Error actualizando usuario');
            }

        } catch (error) {
            console.error('Error actualizando usuario:', error);
            this.mostrarErrorEdit('Error actualizando usuario');
        }
    }

    // Cambiar estado del usuario (activar/desactivar)
    async cambiarEstadoUsuario(usuarioId, nuevoEstado) {
        if (usuarioId === this.user.id) {
            app.showNotification('No puedes cambiar tu propio estado', 'warning');
            return;
        }

        const accion = nuevoEstado ? 'activar' : 'desactivar';
        if (!confirm(`¿Estás seguro de que deseas ${accion} este usuario?`)) {
            return;
        }

        try {
            const response = await apiCall(`${API_BASE}/usuarios/${usuarioId}/estado`, {
                method: 'PUT',
                body: JSON.stringify({ activo: nuevoEstado })
            });

            if (response.ok) {
                app.showNotification(`Usuario ${accion}do exitosamente`, 'success');
                this.loadUsuarios();
            } else {
                const error = await response.json();
                app.showNotification(error.error || `Error ${accion}do usuario`, 'danger');
            }

        } catch (error) {
            console.error(`Error ${accion}do usuario:`, error);
            app.showNotification(`Error ${accion}do usuario`, 'danger');
        }
    }

    // Editar desde detalles
    editarDesdeDetalles() {
        const usuarioId = document.getElementById('editarDesdeDetallesBtn').getAttribute('data-usuario-id');
        if (usuarioId) {
            // Cerrar modal de detalles
            const detallesModal = bootstrap.Modal.getInstance(document.getElementById('detallesUsuarioModal'));
            if (detallesModal) {
                detallesModal.hide();
            }
            
            // Abrir modal de edición
            this.editarUsuario(usuarioId);
        }
    }

    // Mostrar error en formulario de agregar
    mostrarError(mensaje) {
        const errorElement = document.getElementById('formError');
        errorElement.textContent = mensaje;
        errorElement.classList.remove('d-none');
        
        setTimeout(() => {
            errorElement.classList.add('d-none');
        }, 5000);
    }

    // Mostrar error en formulario de editar
    mostrarErrorEdit(mensaje) {
        const errorElement = document.getElementById('editFormError');
        errorElement.textContent = mensaje;
        errorElement.classList.remove('d-none');
        
        setTimeout(() => {
            errorElement.classList.add('d-none');
        }, 5000);
    }

    // Utilidades
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// Inicializar cuando la página cargue
let usuariosManager;

document.addEventListener('DOMContentLoaded', () => {
    const user = checkAuth();
    if (user) {
        usuariosManager = new UsuariosManager();
    }
});