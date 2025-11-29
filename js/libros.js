// Gestión de libros
class LibrosManager {
    constructor() {
        this.libros = [];
        this.filtros = {
            search: '',
            categoria: '',
            autor: '',
            page: 1,
            limit: 12
        };
        this.totalLibros = 0;
        this.totalPages = 0;
        this.categorias = [];
        this.autores = [];
        this.user = null;
        this.init();
    }

    async init() {
        this.user = checkAuth();
        if (!this.user) return;

        this.checkAdminMode();
        this.setupEventListeners();
        await this.loadFilters();
        await this.loadLibros();
        this.updateUIForAuth();
    }

    // Verificar si estamos en modo administración
    checkAdminMode() {
        const urlParams = new URLSearchParams(window.location.search);
        const isAdminMode = urlParams.get('admin') === 'true';
        
        if (isAdminMode && this.user.rol === 'admin') {
            document.querySelectorAll('.admin-only').forEach(el => {
                el.style.display = 'block';
            });
            document.title = 'Gestión de Libros - Biblioteca Digital';
        }
    }

    // Configurar event listeners
    setupEventListeners() {
        // Búsqueda
        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.addEventListener('input', utils.debounce(() => {
                this.filtros.search = searchInput.value;
                this.filtros.page = 1;
                this.loadLibros();
            }, 500));
        }

        // Limpiar búsqueda
        const clearSearch = document.getElementById('clearSearch');
        if (clearSearch) {
            clearSearch.addEventListener('click', () => {
                document.getElementById('searchInput').value = '';
                this.filtros.search = '';
                this.loadLibros();
            });
        }

        // Filtros
        const categoryFilter = document.getElementById('categoryFilter');
        const authorFilter = document.getElementById('authorFilter');
        
        if (categoryFilter) {
            categoryFilter.addEventListener('change', (e) => {
                this.filtros.categoria = e.target.value;
                this.filtros.page = 1;
                this.loadLibros();
            });
        }

        if (authorFilter) {
            authorFilter.addEventListener('change', (e) => {
                this.filtros.autor = e.target.value;
                this.filtros.page = 1;
                this.loadLibros();
            });
        }

        // Guardar libro (admin)
        const guardarLibroBtn = document.getElementById('guardarLibroBtn');
        if (guardarLibroBtn) {
            guardarLibroBtn.addEventListener('click', () => this.guardarLibro());
        }
    }

    // Cargar filtros (categorías y autores)
    async loadFilters() {
        try {
            // Cargar categorías
            const categoriasResponse = await apiCall(`${API_BASE}/libros/categorias/unique`);
            this.categorias = await categoriasResponse.json();
            this.populateFilter('categoryFilter', this.categorias);

            // Cargar autores
            const autoresResponse = await apiCall(`${API_BASE}/libros/autores/unique`);
            this.autores = await autoresResponse.json();
            this.populateFilter('authorFilter', this.autores);

        } catch (error) {
            console.error('Error cargando filtros:', error);
            // Valores por defecto para desarrollo
            this.categorias = ['Literatura', 'Ciencia Ficción', 'Fantasía', 'Misterio'];
            this.autores = ['Gabriel García Márquez', 'George Orwell', 'J.K. Rowling'];
            this.populateFilter('categoryFilter', this.categorias);
            this.populateFilter('authorFilter', this.autores);
        }
    }

    // Poblar select de filtros
    populateFilter(selectId, options) {
        const select = document.getElementById(selectId);
        if (!select) return;
        
        select.innerHTML = `<option value="">Todas las ${selectId.includes('category') ? 'categorías' : 'autores'}</option>`;
        
        options.forEach(option => {
            const optionElement = document.createElement('option');
            optionElement.value = option;
            optionElement.textContent = option;
            select.appendChild(optionElement);
        });
    }

    // Cargar libros
    async loadLibros() {
        const loadingElement = document.getElementById('loadingBooks');
        const booksGrid = document.getElementById('booksGrid');
        const noBooksFound = document.getElementById('noBooksFound');

        if (loadingElement) loadingElement.style.display = 'block';
        if (booksGrid) booksGrid.style.display = 'none';
        if (noBooksFound) noBooksFound.style.display = 'none';

        try {
            const queryParams = new URLSearchParams({
                page: this.filtros.page,
                limit: this.filtros.limit,
                ...(this.filtros.search && { search: this.filtros.search }),
                ...(this.filtros.categoria && { categoria: this.filtros.categoria }),
                ...(this.filtros.autor && { autor: this.filtros.autor })
            });

            const response = await apiCall(`${API_BASE}/libros?${queryParams}`);
            const data = await response.json();

            this.libros = data.libros || [];
            this.totalLibros = data.total || 0;
            this.totalPages = data.totalPages || 1;

            this.renderLibros();
            this.renderPagination();
            this.updateStats();

        } catch (error) {
            console.error('Error cargando libros:', error);
            app.showNotification('Error cargando el catálogo de libros', 'danger');
            
            // Datos de ejemplo para desarrollo
            this.libros = [
                {
                    _id: '1',
                    titulo: 'Cien Años de Soledad',
                    autor: 'Gabriel García Márquez',
                    categoria: 'Literatura',
                    descripcion: 'Una obra maestra del realismo mágico.',
                    ejemplares: 5,
                    ejemplaresDisponibles: 3
                },
                {
                    _id: '2', 
                    titulo: '1984',
                    autor: 'George Orwell',
                    categoria: 'Ciencia Ficción',
                    descripcion: 'Una distopía sobre el control totalitario.',
                    ejemplares: 3,
                    ejemplaresDisponibles: 1
                }
            ];
            this.totalLibros = this.libros.length;
            this.totalPages = 1;
            this.renderLibros();
            this.renderPagination();
            this.updateStats();
        } finally {
            if (loadingElement) loadingElement.style.display = 'none';
        }
    }

    // Renderizar libros en la grid
    renderLibros() {
        const booksGrid = document.getElementById('booksGrid');
        const noBooksFound = document.getElementById('noBooksFound');

        if (!booksGrid || !noBooksFound) return;

        if (this.libros.length === 0) {
            booksGrid.style.display = 'none';
            noBooksFound.style.display = 'block';
            return;
        }

        booksGrid.style.display = 'flex';
        noBooksFound.style.display = 'none';

        booksGrid.innerHTML = this.libros.map(libro => `
            <div class="col-md-6 col-lg-4 col-xl-3">
                <div class="card book-card h-100">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-start mb-2">
                            <span class="badge bg-secondary">${libro.categoria}</span>
                            <span class="badge ${libro.ejemplaresDisponibles > 0 ? 'bg-success' : 'bg-danger'}">
                                ${libro.ejemplaresDisponibles} disp.
                            </span>
                        </div>
                        
                        <h6 class="card-title">${utils.escapeHtml(libro.titulo)}</h6>
                        <p class="card-text text-muted small">
                            <i class="fas fa-user-edit"></i> ${utils.escapeHtml(libro.autor)}
                        </p>
                        
                        ${libro.descripcion ? `
                            <p class="card-text small text-muted">
                                ${this.truncateText(utils.escapeHtml(libro.descripcion), 100)}
                            </p>
                        ` : ''}
                        
                        <div class="mt-auto">
                            <div class="d-grid gap-2">
                                <button class="btn btn-outline-primary btn-sm" 
                                        onclick="librosManager.mostrarDetalles('${libro._id}')">
                                    <i class="fas fa-eye"></i> Ver Detalles
                                </button>
                                
                                ${this.user.rol === 'admin' ? `
                                    <div class="btn-group w-100">
                                        <button class="btn btn-outline-warning btn-sm" 
                                                onclick="librosManager.editarLibro('${libro._id}')">
                                            <i class="fas fa-edit"></i>
                                        </button>
                                        <button class="btn btn-outline-danger btn-sm" 
                                                onclick="librosManager.eliminarLibro('${libro._id}')">
                                            <i class="fas fa-trash"></i>
                                        </button>
                                    </div>
                                ` : ''}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `).join('');
    }

    // Renderizar paginación
    renderPagination() {
        const pagination = document.getElementById('pagination');
        if (!pagination) return;
        
        if (this.totalPages <= 1) {
            pagination.innerHTML = '';
            return;
        }

        let paginationHTML = '';

        // Botón anterior
        paginationHTML += `
            <li class="page-item ${this.filtros.page === 1 ? 'disabled' : ''}">
                <a class="page-link" href="#" onclick="librosManager.changePage(${this.filtros.page - 1})">
                    <i class="fas fa-chevron-left"></i>
                </a>
            </li>
        `;

        // Páginas
        for (let i = 1; i <= this.totalPages; i++) {
            if (i === 1 || i === this.totalPages || (i >= this.filtros.page - 2 && i <= this.filtros.page + 2)) {
                paginationHTML += `
                    <li class="page-item ${i === this.filtros.page ? 'active' : ''}">
                        <a class="page-link" href="#" onclick="librosManager.changePage(${i})">${i}</a>
                    </li>
                `;
            } else if (i === this.filtros.page - 3 || i === this.filtros.page + 3) {
                paginationHTML += `<li class="page-item disabled"><span class="page-link">...</span></li>`;
            }
        }

        // Botón siguiente
        paginationHTML += `
            <li class="page-item ${this.filtros.page === this.totalPages ? 'disabled' : ''}">
                <a class="page-link" href="#" onclick="librosManager.changePage(${this.filtros.page + 1})">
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
        this.loadLibros();
        window.scrollTo(0, 0);
    }

    // Actualizar estadísticas
    updateStats() {
        const totalLibrosText = document.getElementById('totalLibrosText');
        if (totalLibrosText) {
            let text = `${this.totalLibros} libros encontrados`;
            if (this.filtros.search || this.filtros.categoria || this.filtros.autor) {
                text += ' (filtrados)';
            }
            totalLibrosText.textContent = text;
        }
    }

    // Mostrar detalles del libro
    async mostrarDetalles(libroId) {
        try {
            const response = await apiCall(`${API_BASE}/libros/${libroId}`);
            const libro = await response.json();

            // Actualizar modal con datos del libro
            document.getElementById('detallesTituloLibro').textContent = libro.titulo;
            document.getElementById('detallesAutor').textContent = `por ${libro.autor}`;
            document.getElementById('detallesIsbn').textContent = libro.isbn || 'N/A';
            document.getElementById('detallesCategoria').textContent = libro.categoria;
            document.getElementById('detallesEjemplares').textContent = libro.ejemplares;
            document.getElementById('detallesDisponibles').textContent = libro.ejemplaresDisponibles;
            document.getElementById('detallesDescripcion').textContent = libro.descripcion || 'Sin descripción disponible.';
            document.getElementById('detallesAnio').textContent = libro.anioPublicacion || 'N/A';
            document.getElementById('detallesEditorial').textContent = libro.editorial || 'N/A';

            // Actualizar disponibilidad
            const disponibilidadBadge = document.getElementById('disponibilidadBadge');
            const prestarBtn = document.getElementById('prestarBtn');
            
            if (libro.ejemplaresDisponibles > 0) {
                disponibilidadBadge.className = 'badge bg-success';
                disponibilidadBadge.textContent = 'Disponible';
                prestarBtn.disabled = false;
                prestarBtn.innerHTML = '<i class="fas fa-hand-holding"></i> Solicitar Préstamo';
                prestarBtn.onclick = () => this.solicitarPrestamo(libro._id);
            } else {
                disponibilidadBadge.className = 'badge bg-danger';
                disponibilidadBadge.textContent = 'No Disponible';
                prestarBtn.disabled = true;
                prestarBtn.innerHTML = '<i class="fas fa-times"></i> No Disponible';
            }

            // Mostrar modal
            const modal = new bootstrap.Modal(document.getElementById('detallesLibroModal'));
            modal.show();

        } catch (error) {
            console.error('Error cargando detalles del libro:', error);
            app.showNotification('Error cargando detalles del libro', 'danger');
        }
    }

    // Solicitar préstamo
    async solicitarPrestamo(libroId) {
        try {
            const fechaDevolucion = new Date();
            fechaDevolucion.setDate(fechaDevolucion.getDate() + 14); // 2 semanas

            const prestamoData = {
                libroId: libroId,
                fechaDevolucion: fechaDevolucion.toISOString()
            };

            const response = await apiCall(`${API_BASE}/prestamos`, {
                method: 'POST',
                body: JSON.stringify(prestamoData)
            });

            if (response.ok) {
                app.showNotification('Préstamo solicitado exitosamente', 'success');
                
                // Cerrar modal y actualizar lista
                const modal = bootstrap.Modal.getInstance(document.getElementById('detallesLibroModal'));
                if (modal) modal.hide();
                
                this.loadLibros(); // Recargar para actualizar disponibilidad
            } else {
                const error = await response.json();
                app.showNotification(error.error || 'Error solicitando préstamo', 'danger');
            }

        } catch (error) {
            console.error('Error solicitando préstamo:', error);
            app.showNotification('Error solicitando préstamo', 'danger');
        }
    }

    // Guardar libro (admin)
    async guardarLibro() {
        const form = document.getElementById('agregarLibroForm');
        const errorElement = document.getElementById('formError');

        // Validación básica
        const titulo = document.getElementById('titulo').value.trim();
        const autor = document.getElementById('autor').value.trim();
        const categoria = document.getElementById('categoria').value.trim();

        if (!titulo || !autor || !categoria) {
            this.mostrarError('Todos los campos marcados con * son requeridos');
            return;
        }

        try {
            const libroData = {
                titulo: titulo,
                autor: autor,
                categoria: categoria,
                isbn: document.getElementById('isbn').value.trim(),
                descripcion: document.getElementById('descripcion').value.trim(),
                ejemplares: parseInt(document.getElementById('ejemplares').value) || 1,
                anioPublicacion: document.getElementById('anioPublicacion').value ? 
                    parseInt(document.getElementById('anioPublicacion').value) : undefined,
                editorial: document.getElementById('editorial').value.trim()
            };

            const response = await apiCall(`${API_BASE}/libros`, {
                method: 'POST',
                body: JSON.stringify(libroData)
            });

            if (response.ok) {
                app.showNotification('Libro agregado exitosamente', 'success');
                
                // Cerrar modal y limpiar formulario
                const modal = bootstrap.Modal.getInstance(document.getElementById('agregarLibroModal'));
                if (modal) modal.hide();
                if (form) form.reset();
                
                // Recargar libros y filtros
                await this.loadLibros();
                await this.loadFilters();
            } else {
                const error = await response.json();
                this.mostrarError(error.error || 'Error guardando libro');
            }

        } catch (error) {
            console.error('Error guardando libro:', error);
            this.mostrarError('Error guardando libro');
        }
    }

    // Editar libro (admin)
    async editarLibro(libroId) {
        app.showNotification('Funcionalidad de edición en desarrollo', 'info');
    }

    // Eliminar libro (admin)
    async eliminarLibro(libroId) {
        if (!confirm('¿Estás seguro de que deseas eliminar este libro?')) {
            return;
        }

        try {
            const response = await apiCall(`${API_BASE}/libros/${libroId}`, {
                method: 'DELETE'
            });

            if (response.ok) {
                app.showNotification('Libro eliminado exitosamente', 'success');
                this.loadLibros();
            } else {
                const error = await response.json();
                app.showNotification(error.error || 'Error eliminando libro', 'danger');
            }

        } catch (error) {
            console.error('Error eliminando libro:', error);
            app.showNotification('Error eliminando libro', 'danger');
        }
    }

    // Mostrar error en formulario
    mostrarError(mensaje) {
        const errorElement = document.getElementById('formError');
        if (errorElement) {
            errorElement.textContent = mensaje;
            errorElement.classList.remove('d-none');
            
            setTimeout(() => {
                errorElement.classList.add('d-none');
            }, 5000);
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

    // Utilidades
    truncateText(text, maxLength) {
        if (!text) return '';
        if (text.length <= maxLength) return text;
        return text.substr(0, maxLength) + '...';
    }
}

// Inicializar cuando la página cargue
let librosManager;

document.addEventListener('DOMContentLoaded', () => {
    const user = checkAuth();
    if (user) {
        librosManager = new LibrosManager();
    }
});