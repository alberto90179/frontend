// Dashboard functionality
class Dashboard {
    constructor() {
        this.user = null;
        this.init();
    }

    async init() {
        this.user = checkAuth();
        if (!this.user) return;

        this.updateUserInfo();
        await this.loadStats();
        await this.loadRecentPrestamos();
        this.checkAdminFeatures();
    }

    // Actualizar información del usuario
    updateUserInfo() {
        if (this.user) {
            const userName = document.getElementById('userName');
            const welcomeMessage = document.getElementById('welcomeMessage');
            
            if (userName) userName.textContent = this.user.nombre;
            if (welcomeMessage) {
                welcomeMessage.textContent = `Bienvenido de vuelta, ${this.user.nombre}.`;
            }
        }
    }

    // Cargar estadísticas
    async loadStats() {
        try {
            // Cargar total de libros
            const librosResponse = await apiCall(`${API_BASE}/libros?limit=1`);
            const librosData = await librosResponse.json();
            document.getElementById('totalLibros').textContent = librosData.total || 0;

            // Cargar préstamos del usuario
            const prestamosResponse = await apiCall(`${API_BASE}/prestamos`);
            const prestamosData = await prestamosResponse.json();
            const prestamosActivos = prestamosData.filter(p => p.estado === 'activo').length;
            
            document.getElementById('prestamosActivos').textContent = prestamosActivos;
            document.getElementById('librosDisponibles').textContent = (librosData.total - prestamosActivos) || 0;

            // Cargar usuarios (solo admin)
            if (this.user.rol === 'admin') {
                const usuariosResponse = await apiCall(`${API_BASE}/usuarios?limit=1`);
                const usuariosData = await usuariosResponse.json();
                document.getElementById('usuariosRegistrados').textContent = usuariosData.total || 0;
            } else {
                document.getElementById('usuariosRegistrados').textContent = 'N/A';
            }

        } catch (error) {
            console.error('Error cargando estadísticas:', error);
            // Valores por defecto
            document.getElementById('totalLibros').textContent = '0';
            document.getElementById('prestamosActivos').textContent = '0';
            document.getElementById('librosDisponibles').textContent = '0';
            document.getElementById('usuariosRegistrados').textContent = '0';
        }
    }

    // Cargar préstamos recientes
    async loadRecentPrestamos() {
        const container = document.getElementById('prestamosRecientes');
        
        try {
            const response = await apiCall(`${API_BASE}/prestamos?limit=5`);
            const prestamos = await response.json();

            if (!prestamos || prestamos.length === 0) {
                container.innerHTML = `
                    <div class="text-center py-4">
                        <i class="fas fa-inbox fa-3x text-muted mb-3"></i>
                        <p class="text-muted">No tienes préstamos recientes</p>
                        <a href="libros.html" class="btn btn-primary mt-3">
                            <i class="fas fa-book"></i> Explorar Catálogo
                        </a>
                    </div>
                `;
                return;
            }

            let html = '';
            prestamos.forEach(prestamo => {
                const diasRestantes = this.calcularDiasRestantes(prestamo.fechaDevolucion);
                const badgeClass = prestamo.estado === 'activo' ? 
                    (diasRestantes <= 3 ? 'bg-warning' : 'bg-success') : 
                    'bg-secondary';
                
                html += `
                    <div class="card mb-3">
                        <div class="card-body">
                            <div class="row align-items-center">
                                <div class="col">
                                    <h6 class="card-title mb-1">${prestamo.libro?.titulo || 'Libro no disponible'}</h6>
                                    <p class="card-text text-muted small mb-1">
                                        <i class="fas fa-user-edit"></i> ${prestamo.libro?.autor || 'Autor no disponible'}
                                    </p>
                                    <p class="card-text small mb-0">
                                        <span class="text-muted">Devolución:</span> 
                                        ${utils.formatDate(prestamo.fechaDevolucion)}
                                    </p>
                                </div>
                                <div class="col-auto">
                                    <span class="badge ${badgeClass}">
                                        ${prestamo.estado === 'activo' ? 
                                            (diasRestantes <= 3 ? 'Por vencer' : 'Activo') : 
                                            utils.capitalize(prestamo.estado)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                `;
            });

            container.innerHTML = html;

        } catch (error) {
            console.error('Error cargando préstamos:', error);
            container.innerHTML = `
                <div class="alert alert-danger">
                    Error cargando los préstamos recientes
                </div>
            `;
        }
    }

    // Verificar y mostrar características de admin
    checkAdminFeatures() {
        if (this.user && this.user.rol === 'admin') {
            const adminElements = document.querySelectorAll('.admin-only');
            adminElements.forEach(el => {
                el.style.display = 'block';
            });
        }
    }

    // Calcular días restantes
    calcularDiasRestantes(fechaDevolucion) {
        const hoy = new Date();
        const devolucion = new Date(fechaDevolucion);
        const diffTime = devolucion - hoy;
        return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    }
}

// Inicializar dashboard cuando la página cargue
document.addEventListener('DOMContentLoaded', () => {
    const user = checkAuth();
    if (user) {
        new Dashboard();
    }
});