// Gestión de préstamos
class PrestamosManager {
    constructor() {
        this.prestamos = {
            activos: [],
            vencidos: [],
            historial: [],
            todos: []
        };
        this.user = null;
        this.filtrosAdmin = {
            search: '',
            estado: ''
        };
        this.init();
    }

    async init() {
        this.user = checkAuth();
        if (!this.user) return;

        this.setupEventListeners();
        this.updateUIForAuth();
        await this.loadPrestamosActivos();
        this.updateStats();
    }

    // Configurar event listeners
    setupEventListeners() {
        // Tabs
        const tabs = document.querySelectorAll('#prestamosTabs button[data-bs-toggle="tab"]');
        tabs.forEach(tab => {
            tab.addEventListener('shown.bs.tab', (event) => {
                const target = event.target.getAttribute('data-bs-target');
                this.handleTabChange(target);
            });
        });

        // Buscador admin
        const adminSearch = document.getElementById('adminSearch');
        if (adminSearch) {
            adminSearch.addEventListener('input', utils.debounce(() => {
                this.filtrosAdmin.search = adminSearch.value;
                this.loadPrestamosAdmin();
            }, 500));
        }

        // Filtro estado admin
        const adminEstadoFilter = document.getElementById('adminEstadoFilter');
        if (adminEstadoFilter) {
            adminEstadoFilter.addEventListener('change', () => {
                this.filtrosAdmin.estado = adminEstadoFilter.value;
                this.loadPrestamosAdmin();
            });
        }
    }

    // Manejar cambio de pestaña
    async handleTabChange(target) {
        switch (target) {
            case '#activos':
                await this.loadPrestamosActivos();
                break;
            case '#vencidos':
                await this.loadPrestamosVencidos();
                break;
            case '#historial':
                await this.loadHistorial();
                break;
            case '#todos':
                if (this.user.rol === 'admin') {
                    await this.loadPrestamosAdmin();
                }
                break;
        }
    }

    // Cargar préstamos activos
    async loadPrestamosActivos() {
        const loadingElement = document.getElementById('loadingActivos');
        const listElement = document.getElementById('prestamosActivosList');
        const noDataElement = document.getElementById('noActivosFound');

        this.showLoading(loadingElement, listElement, noDataElement);

        try {
            const response = await apiCall(`${API_BASE}/prestamos`);
            let prestamos = await response.json();

            // Filtrar solo activos
            this.prestamos.activos = prestamos.filter(p => p.estado === 'activo');
            this.renderPrestamosActivos();
            this.updateBadge('badgeActivos', this.prestamos.activos.length);

        } catch (error) {
            console.error('Error cargando préstamos activos:', error);
            app.showNotification('Error cargando préstamos activos', 'danger');
            
            // Datos de ejemplo para desarrollo
            this.prestamos.activos = [
                {
                    _id: '1',
                    libro: {
                        titulo: 'Cien Años de Soledad',
                        autor: 'Gabriel García Márquez',
                        isbn: '9788437604947',
                        categoria: 'Literatura'
                    },
                    fechaPrestamo: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
                    fechaDevolucion: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
                    estado: 'activo',
                    renovaciones: 0
                }
            ];
            this.renderPrestamosActivos();
            this.updateBadge('badgeActivos', this.prestamos.activos.length);
        } finally {
            if (loadingElement) loadingElement.style.display = 'none';
        }
    }

    // Cargar préstamos vencidos
    async loadPrestamosVencidos() {
        const loadingElement = document.getElementById('loadingVencidos');
        const listElement = document.getElementById('prestamosVencidosList');
        const noDataElement = document.getElementById('noVencidosFound');

        this.showLoading(loadingElement, listElement, noDataElement);

        try {
            const response = await apiCall(`${API_BASE}/prestamos`);
            let prestamos = await response.json();

            // Filtrar vencidos (fecha de devolución pasada y estado activo)
            const ahora = new Date();
            this.prestamos.vencidos = prestamos.filter(p => 
                p.estado === 'activo' && new Date(p.fechaDevolucion) < ahora
            );
            
            this.renderPrestamosVencidos();
            this.updateBadge('badgeVencidos', this.prestamos.vencidos.length);

        } catch (error) {
            console.error('Error cargando préstamos vencidos:', error);
            app.showNotification('Error cargando préstamos vencidos', 'danger');
            
            // Datos de ejemplo
            this.prestamos.vencidos = [];
            this.renderPrestamosVencidos();
            this.updateBadge('badgeVencidos', 0);
        } finally {
            if (loadingElement) loadingElement.style.display = 'none';
        }
    }

    // Cargar historial
    async loadHistorial() {
        const loadingElement = document.getElementById('loadingHistorial');
        const listElement = document.getElementById('prestamosHistorialList');
        const noDataElement = document.getElementById('noHistorialFound');

        this.showLoading(loadingElement, listElement, noDataElement);

        try {
            const response = await apiCall(`${API_BASE}/prestamos`);
            let prestamos = await response.json();

            // Filtrar devueltos
            this.prestamos.historial = prestamos.filter(p => p.estado === 'devuelto');
            this.renderHistorial();
            this.updateBadge('badgeHistorial', this.prestamos.historial.length);

        } catch (error) {
            console.error('Error cargando historial:', error);
            app.showNotification('Error cargando historial', 'danger');
            
            // Datos de ejemplo
            this.prestamos.historial = [
                {
                    _id: '3',
                    libro: {
                        titulo: 'El Quijote de la Mancha',
                        autor: 'Miguel de Cervantes',
                        categoria: 'Clásicos'
                    },
                    fechaPrestamo: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
                    fechaDevolucion: new Date(Date.now() - 16 * 24 * 60 * 60 * 1000).toISOString(),
                    fechaDevolucionReal: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
                    estado: 'devuelto'
                }
            ];
            this.renderHistorial();
            this.updateBadge('badgeHistorial', this.prestamos.historial.length);
        } finally {
            if (loadingElement) loadingElement.style.display = 'none';
        }
    }

    // Cargar todos los préstamos (admin)
    async loadPrestamosAdmin() {
        if (this.user.rol !== 'admin') return;

        const loadingElement = document.getElementById('loadingTodos');
        const tableBody = document.getElementById('prestamosAdminTableBody');
        const noDataElement = document.getElementById('noTodosFound');

        if (loadingElement) loadingElement.style.display = 'block';
        if (tableBody) tableBody.innerHTML = '';
        if (noDataElement) noDataElement.style.display = 'none';

        try {
            // En una implementación real, habría un endpoint para todos los préstamos
            const response = await apiCall(`${API_BASE}/prestamos`);
            this.prestamos.todos = await response.json();
            
            // Aplicar filtros
            if (this.filtrosAdmin.search) {
                this.prestamos.todos = this.prestamos.todos.filter(p => 
                    p.libro.titulo.toLowerCase().includes(this.filtrosAdmin.search.toLowerCase()) ||
                    (p.usuario && p.usuario.nombre.toLowerCase().includes(this.filtrosAdmin.search.toLowerCase()))
                );
            }
            
            if (this.filtrosAdmin.estado) {
                this.prestamos.todos = this.prestamos.todos.filter(p => p.estado === this.filtrosAdmin.estado);
            }

            this.renderPrestamosAdmin();
            this.updateBadge('badgeTodos', this.prestamos.todos.length);

        } catch (error) {
            console.error('Error cargando préstamos admin:', error);
            app.showNotification('Error cargando préstamos', 'danger');
            
            // Datos de ejemplo
            this.prestamos.todos = [];
            this.renderPrestamosAdmin();
            this.updateBadge('badgeTodos', 0);
        } finally {
            if (loadingElement) loadingElement.style.display = 'none';
        }
    }

    // Renderizar préstamos activos
    renderPrestamosActivos() {
        const listElement = document.getElementById('prestamosActivosList');
        const noDataElement = document.getElementById('noActivosFound');

        if (!listElement || !noDataElement) return;

        if (this.prestamos.activos.length === 0) {
            listElement.style.display = 'none';
            noDataElement.style.display = 'block';
            return;
        }

        listElement.style.display = 'block';
        noDataElement.style.display = 'none';

        listElement.innerHTML = this.prestamos.activos.map(prestamo => {
            const diasRestantes = this.calcularDiasRestantes(prestamo.fechaDevolucion);
            const badgeClass = diasRestantes <= 3 ? 'bg-warning' : 'bg-success';
            
            return `
                <div class="col-12">
                    <div class="card prestamo-card">
                        <div class="card-body">
                            <div class="row align-items-center">
                                <div class="col-md-6">
                                    <h6 class="card-title mb-1">${prestamo.libro?.titulo || 'Libro no disponible'}</h6>
                                    <p class="card-text text-muted small mb-1">
                                        <i class="fas fa-user-edit"></i> ${prestamo.libro?.autor || 'Autor no disponible'}
                                    </p>
                                    <p class="card-text small mb-0">
                                        <span class="text-muted">Devolución:</span> 
                                        ${utils.formatDate(prestamo.fechaDevolucion)}
                                    </p>
                                </div>
                                <div class="col-md-3">
                                    <div class="text-center">
                                        <div class="h5 mb-1 ${diasRestantes <= 3 ? 'text-warning' : 'text-success'}">
                                            ${diasRestantes}
                                        </div>
                                        <small class="text-muted">días restantes</small>
                                    </div>
                                </div>
                                <div class="col-md-3">
                                    <div class="d-grid gap-2">
                                        <button class="btn btn-outline-primary btn-sm" 
                                                onclick="prestamosManager.mostrarDetalles('${prestamo._id}')">
                                            <i class="fas fa-eye"></i> Detalles
                                        </button>
                                        ${diasRestantes > 0 ? `
                                            <button class="btn btn-outline-success btn-sm" 
                                                    onclick="prestamosManager.renovarPrestamo('${prestamo._id}')">
                                                <i class="fas fa-redo"></i> Renovar
                                            </button>
                                        ` : ''}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    // Renderizar préstamos vencidos
    renderPrestamosVencidos() {
        const listElement = document.getElementById('prestamosVencidosList');
        const noDataElement = document.getElementById('noVencidosFound');

        if (!listElement || !noDataElement) return;

        if (this.prestamos.vencidos.length === 0) {
            listElement.style.display = 'none';
            noDataElement.style.display = 'block';
            return;
        }

        listElement.style.display = 'block';
        noDataElement.style.display = 'none';

        listElement.innerHTML = this.prestamos.vencidos.map(prestamo => {
            const diasRetraso = this.calcularDiasRetraso(prestamo.fechaDevolucion);
            
            return `
                <div class="col-12">
                    <div class="card prestamo-card border-danger">
                        <div class="card-body">
                            <div class="row align-items-center">
                                <div class="col-md-6">
                                    <h6 class="card-title mb-1">${prestamo.libro?.titulo || 'Libro no disponible'}</h6>
                                    <p class="card-text text-muted small mb-1">
                                        <i class="fas fa-user-edit"></i> ${prestamo.libro?.autor || 'Autor no disponible'}
                                    </p>
                                    <p class="card-text small text-danger mb-0">
                                        <i class="fas fa-exclamation-triangle"></i> 
                                        ${diasRetraso} días de retraso
                                    </p>
                                </div>
                                <div class="col-md-3">
                                    <div class="text-center">
                                        <div class="h5 mb-1 text-danger">
                                            $${diasRetraso * 5} <!-- $5 por día de retraso -->
                                        </div>
                                        <small class="text-muted">multa pendiente</small>
                                    </div>
                                </div>
                                <div class="col-md-3">
                                    <div class="d-grid gap-2">
                                        <button class="btn btn-outline-primary btn-sm" 
                                                onclick="prestamosManager.mostrarDetalles('${prestamo._id}')">
                                            <i class="fas fa-eye"></i> Detalles
                                        </button>
                                        <button class="btn btn-danger btn-sm" 
                                                onclick="prestamosManager.devolverPrestamo('${prestamo._id}')">
                                            <i class="fas fa-undo"></i> Devolver
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    // Renderizar historial
    renderHistorial() {
        const listElement = document.getElementById('prestamosHistorialList');
        const noDataElement = document.getElementById('noHistorialFound');

        if (!listElement || !noDataElement) return;

        if (this.prestamos.historial.length === 0) {
            listElement.style.display = 'none';
            noDataElement.style.display = 'block';
            return;
        }

        listElement.style.display = 'block';
        noDataElement.style.display = 'none';

        listElement.innerHTML = this.prestamos.historial.map(prestamo => {
            return `
                <div class="col-12">
                    <div class="card prestamo-card border-secondary">
                        <div class="card-body">
                            <div class="row align-items-center">
                                <div class="col-md-8">
                                    <h6 class="card-title mb-1">${prestamo.libro?.titulo || 'Libro no disponible'}</h6>
                                    <p class="card-text text-muted small mb-1">
                                        <i class="fas fa-user-edit"></i> ${prestamo.libro?.autor || 'Autor no disponible'}
                                    </p>
                                    <p class="card-text small text-muted mb-0">
                                        <i class="fas fa-calendar"></i> 
                                        Devuelto: ${utils.formatDate(prestamo.fechaDevolucionReal || prestamo.fechaDevolucion)}
                                    </p>
                                </div>
                                <div class="col-md-4 text-end">
                                    <span class="badge bg-success">Devuelto</span>
                                    <button class="btn btn-outline-primary btn-sm mt-2" 
                                            onclick="prestamosManager.mostrarDetalles('${prestamo._id}')">
                                        <i class="fas fa-eye"></i> Ver Detalles
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    // Renderizar préstamos admin
    renderPrestamosAdmin() {
        const tableBody = document.getElementById('prestamosAdminTableBody');
        const noDataElement = document.getElementById('noTodosFound');

        if (!tableBody || !noDataElement) return;

        if (this.prestamos.todos.length === 0) {
            tableBody.innerHTML = '';
            noDataElement.style.display = 'block';
            return;
        }

        noDataElement.style.display = 'none';

        tableBody.innerHTML = this.prestamos.todos.map(prestamo => {
            const estadoBadge = this.getEstadoBadge(prestamo.estado);
            const multa = prestamo.estado === 'vencido' ? this.calcularDiasRetraso(prestamo.fechaDevolucion) * 5 : 0;
            
            return `
                <tr>
                    <td>
                        <strong>${prestamo.libro?.titulo || 'N/A'}</strong><br>
                        <small class="text-muted">${prestamo.libro?.autor || 'N/A'}</small>
                    </td>
                    <td>${prestamo.usuario?.nombre || 'Usuario no disponible'}</td>
                    <td>${utils.formatDate(prestamo.fechaPrestamo)}</td>
                    <td>${utils.formatDate(prestamo.fechaDevolucion)}</td>
                    <td>${estadoBadge}</td>
                    <td class="${multa > 0 ? 'text-danger fw-bold' : ''}">
                        $${multa}
                    </td>
                    <td>
                        <div class="btn-group btn-group-sm">
                            <button class="btn btn-outline-primary" 
                                    onclick="prestamosManager.mostrarDetalles('${prestamo._id}')">
                                <i class="fas fa-eye"></i>
                            </button>
                            ${prestamo.estado === 'activo' || prestamo.estado === 'vencido' ? `
                                <button class="btn btn-outline-success" 
                                        onclick="prestamosManager.devolverPrestamo('${prestamo._id}')">
                                    <i class="fas fa-undo"></i>
                                </button>
                            ` : ''}
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    }

    // Mostrar detalles del préstamo
    async mostrarDetalles(prestamoId) {
        try {
            const response = await apiCall(`${API_BASE}/prestamos/${prestamoId}`);
            const prestamo = await response.json();

            if (!prestamo) {
                app.showNotification('Préstamo no encontrado', 'danger');
                return;
            }

            // Actualizar modal con datos del préstamo
            document.getElementById('detallesLibroTitulo').textContent = prestamo.libro?.titulo || 'Libro no disponible';
            document.getElementById('detallesLibroAutor').textContent = prestamo.libro?.autor || 'Autor no disponible';
            document.getElementById('detallesLibroIsbn').textContent = prestamo.libro?.isbn || 'N/A';
            document.getElementById('detallesLibroCategoria').textContent = prestamo.libro?.categoria || 'N/A';
            
            document.getElementById('detallesFechaPrestamo').textContent = utils.formatDate(prestamo.fechaPrestamo);
            document.getElementById('detallesFechaDevolucion').textContent = utils.formatDate(prestamo.fechaDevolucion);
            
            const diasRestantes = this.calcularDiasRestantes(prestamo.fechaDevolucion);
            document.getElementById('detallesDiasRestantes').textContent = 
                prestamo.estado === 'activo' ? `${diasRestantes} días` : 'N/A';
            
            document.getElementById('detallesRenovaciones').textContent = `${prestamo.renovaciones || 0}/2`;

            // Estado y multa
            const estadoBadge = document.getElementById('detallesEstadoBadge');
            estadoBadge.className = `badge ${this.getEstadoBadgeClass(prestamo.estado)}`;
            estadoBadge.textContent = this.getEstadoTexto(prestamo.estado);

            const multaContainer = document.getElementById('detallesMultaContainer');
            const multaElement = document.getElementById('detallesMulta');
            
            if (prestamo.estado === 'vencido') {
                const multa = this.calcularDiasRetraso(prestamo.fechaDevolucion) * 5;
                multaContainer.style.display = 'block';
                multaElement.textContent = `$${multa}`;
            } else {
                multaContainer.style.display = 'none';
            }

            // Configurar botones de acción
            this.configurarBotonesAccion(prestamo);

            // Mostrar modal
            const modal = new bootstrap.Modal(document.getElementById('detallesPrestamoModal'));
            modal.show();

        } catch (error) {
            console.error('Error cargando detalles del préstamo:', error);
            app.showNotification('Error cargando detalles del préstamo', 'danger');
        }
    }

    // Configurar botones de acción en detalles
    configurarBotonesAccion(prestamo) {
        const renovarBtn = document.getElementById('renovarPrestamoBtn');
        const devolverBtn = document.getElementById('devolverPrestamoBtn');

        if (renovarBtn) {
            if (prestamo.estado === 'activo' && (prestamo.renovaciones || 0) < 2) {
                renovarBtn.style.display = 'block';
                renovarBtn.onclick = () => this.renovarPrestamo(prestamo._id);
            } else {
                renovarBtn.style.display = 'none';
            }
        }

        if (devolverBtn) {
            if (prestamo.estado === 'activo' || prestamo.estado === 'vencido') {
                devolverBtn.style.display = 'block';
                devolverBtn.onclick = () => this.devolverPrestamo(prestamo._id);
            } else {
                devolverBtn.style.display = 'none';
            }
        }
    }

    // Renovar préstamo
    async renovarPrestamo(prestamoId) {
        if (!confirm('¿Estás seguro de que deseas renovar este préstamo por 14 días más?')) {
            return;
        }

        try {
            // En una implementación real, aquí iría la llamada a la API
            app.showNotification('Préstamo renovado exitosamente', 'success');
            
            // Recargar datos
            await this.loadPrestamosActivos();
            
            // Cerrar modal
            const modal = bootstrap.Modal.getInstance(document.getElementById('detallesPrestamoModal'));
            if (modal) modal.hide();

        } catch (error) {
            console.error('Error renovando préstamo:', error);
            app.showNotification('Error renovando préstamo', 'danger');
        }
    }

    // Devolver préstamo
    async devolverPrestamo(prestamoId) {
        if (!confirm('¿Estás seguro de que deseas marcar este libro como devuelto?')) {
            return;
        }

        try {
            // En una implementación real, aquí iría la llamada a la API
            app.showNotification('Libro devuelto exitosamente', 'success');
            
            // Recargar datos
            await this.loadPrestamosActivos();
            await this.loadPrestamosVencidos();
            await this.loadHistorial();
            
            // Cerrar modal si está abierto
            const modal = bootstrap.Modal.getInstance(document.getElementById('detallesPrestamoModal'));
            if (modal) modal.hide();

        } catch (error) {
            console.error('Error devolviendo préstamo:', error);
            app.showNotification('Error devolviendo préstamo', 'danger');
        }
    }

    // Actualizar estadísticas
    updateStats() {
        const prestamosActivos = document.getElementById('prestamosActivos');
        const prestamosVencidos = document.getElementById('prestamosVencidos');
        const totalMultas = document.getElementById('totalMultas');
        const historialTotal = document.getElementById('historialTotal');

        if (prestamosActivos) prestamosActivos.textContent = this.prestamos.activos.length;
        if (prestamosVencidos) prestamosVencidos.textContent = this.prestamos.vencidos.length;
        
        const multaTotal = this.prestamos.vencidos.reduce((sum, p) => {
            return sum + (this.calcularDiasRetraso(p.fechaDevolucion) * 5);
        }, 0);
        
        if (totalMultas) totalMultas.textContent = `$${multaTotal}`;
        if (historialTotal) historialTotal.textContent = this.prestamos.historial.length;

        // Actualizar texto del total
        const totalPrestamosText = document.getElementById('totalPrestamosText');
        if (totalPrestamosText) {
            const totalActivos = this.prestamos.activos.length;
            totalPrestamosText.textContent = `${totalActivos} préstamo${totalActivos !== 1 ? 's' : ''} activo${totalActivos !== 1 ? 's' : ''}`;
        }
    }

    // Actualizar badge
    updateBadge(badgeId, count) {
        const badge = document.getElementById(badgeId);
        if (badge) {
            badge.textContent = count;
            badge.style.display = count > 0 ? 'inline-block' : 'none';
        }
    }

    // Mostrar loading state
    showLoading(loadingElement, contentElement, noDataElement) {
        if (loadingElement) loadingElement.style.display = 'block';
        if (contentElement) contentElement.style.display = 'none';
        if (noDataElement) noDataElement.style.display = 'none';
    }

    // Calcular días restantes
    calcularDiasRestantes(fechaDevolucion) {
        const hoy = new Date();
        const devolucion = new Date(fechaDevolucion);
        const diffTime = devolucion - hoy;
        return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    }

    // Calcular días de retraso
    calcularDiasRetraso(fechaDevolucion) {
        const hoy = new Date();
        const devolucion = new Date(fechaDevolucion);
        const diffTime = hoy - devolucion;
        return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    }

    // Obtener badge de estado
    getEstadoBadge(estado) {
        const clase = this.getEstadoBadgeClass(estado);
        const texto = this.getEstadoTexto(estado);
        return `<span class="badge ${clase}">${texto}</span>`;
    }

    // Obtener clase CSS para badge de estado
    getEstadoBadgeClass(estado) {
        switch (estado) {
            case 'activo': return 'bg-success';
            case 'vencido': return 'bg-danger';
            case 'devuelto': return 'bg-secondary';
            default: return 'bg-secondary';
        }
    }

    // Obtener texto de estado
    getEstadoTexto(estado) {
        switch (estado) {
            case 'activo': return 'Activo';
            case 'vencido': return 'Vencido';
            case 'devuelto': return 'Devuelto';
            default: return estado || 'Desconocido';
        }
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
let prestamosManager;

document.addEventListener('DOMContentLoaded', () => {
    const user = checkAuth();
    if (user) {
        prestamosManager = new PrestamosManager();
    }
});