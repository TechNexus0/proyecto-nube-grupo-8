const API_URL = "http://127.0.0.1:8000/libros";

const formLibro = document.getElementById("form-libro");
const inputTitulo = document.getElementById("titulo");
const inputDescripcion = document.getElementById("descripcion");
const contenedorLibros = document.getElementById("contenedor-libros");
const loadingSpinner = document.getElementById("loading-spinner");
const errorMessage = document.getElementById("error-message");
const contadorLibros = document.getElementById("contador-libros");
const contadorFiltrados = document.getElementById("contador-filtrados");
const tituloVista = document.getElementById("titulo-vista");
const botonesFiltro = document.querySelectorAll(".nav-btn[data-filtro]");

let librosCache = [];
let filtroActual = "todos";

document.addEventListener("DOMContentLoaded", obtenerLibros);
formLibro.addEventListener("submit", crearLibro);

botonesFiltro.forEach(btn => {
    btn.addEventListener("click", () => {
        filtroActual = btn.dataset.filtro;
        botonesFiltro.forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        actualizarEncabezadoVista();
        renderizarLibros();
    });
});

function actualizarEncabezadoVista() {
    if (filtroActual === "disponibles") {
        tituloVista.innerHTML = `<i class="fa-solid fa-circle-check"></i> Libros Disponibles`;
    } else if (filtroActual === "no-disponibles") {
        tituloVista.innerHTML = `<i class="fa-solid fa-book-bookmark"></i> Libros en Préstamo / No Disponibles`;
    } else {
        tituloVista.innerHTML = `<i class="fa-solid fa-grip"></i> Catálogo de Libros`;
    }
}

async function obtenerLibros() {
    mostrarCargando(true);
    ocultarError();

    try {
        const respuesta = await fetch(API_URL);

        if (!respuesta.ok) {
            throw new Error(`Error en la petición: ${respuesta.status}`);
        }

        librosCache = await respuesta.json();
        renderizarLibros();

    } catch (error) {
        console.error("Error al obtener libros:", error);
        mostrarError("No se pudo conectar con el servidor Backend o la base de datos.");
    } finally {
        mostrarCargando(false);
    }
}

async function crearLibro(e) {
    e.preventDefault();

    const nuevoLibro = {
        titulo: inputTitulo.value.trim(),
        descripcion: inputDescripcion.value.trim(),
        disponible: false
    };

    try {
        const respuesta = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(nuevoLibro)
        });

        if (!respuesta.ok) {
            const dataError = await respuesta.json().catch(() => ({}));
            const detalle = Array.isArray(dataError.detail)
                ? dataError.detail.map(err => err.msg).join(", ")
                : (dataError.detail || "Error al guardar el libro");
            throw new Error(detalle);
        }

        formLibro.reset();
        await obtenerLibros();

    } catch (error) {
        alert(`Atención: ${error.message}`);
    }
}

async function cambiarEstadoLibro(id, estadoActual) {
    try {
        const respuesta = await fetch(`${API_URL}/${id}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                disponible: !estadoActual
            })
        });

        if (!respuesta.ok) {
            throw new Error("Error al actualizar el libro");
        }

        await obtenerLibros();

    } catch (error) {
        console.error("Error en PUT:", error);
        alert("No se pudo actualizar el estado del libro.");
    }
}

async function eliminarLibro(id) {
    if (!confirm("¿Está seguro de eliminar este libro permanentemente?")) return;

    try {
        const respuesta = await fetch(`${API_URL}/${id}`, {
            method: "DELETE"
        });

        if (!respuesta.ok) {
            throw new Error("Error al eliminar el libro");
        }

        await obtenerLibros();
    } catch (error) {
        console.error("Error en DELETE:", error);
        alert("No se pudo eliminar el libro.");
    }
}

function obtenerLibrosFiltrados() {
    if (filtroActual === "disponibles") {
        return librosCache.filter(libro => Boolean(libro.disponible));
    }
    if (filtroActual === "no-disponibles") {
        return librosCache.filter(libro => !Boolean(libro.disponible));
    }
    return librosCache;
}

function renderizarLibros() {
    const totalGeneral = librosCache.length;
    const filtrados = obtenerLibrosFiltrados();

    contadorLibros.textContent = `${totalGeneral} Libro${totalGeneral !== 1 ? "s" : ""}`;
    contadorFiltrados.textContent = `Mostrando ${filtrados.length}`;

    contenedorLibros.innerHTML = "";

    if (filtrados.length === 0) {
        contenedorLibros.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-inbox fa-2x"></i>
                <p style="margin-top: 10px;">No hay libros para mostrar en esta vista.</p>
            </div>
        `;
        return;
    }

    filtrados.forEach(libro => {
        const libroId = libro._id ?? libro.id;
        const estaDisponible = Boolean(libro.disponible);

        const card = document.createElement("article");
        card.className = `libro-card ${estaDisponible ? "disponible" : ""}`;

        card.innerHTML = `
            <div class="libro-info">
                <div class="card-top">
                    <span class="estado-tag ${estaDisponible ? "ok" : "prestado"}">
                        ${estaDisponible ? "Disponible" : "En préstamo"}
                    </span>
                </div>
                <h3>${escapeHTML(libro.titulo)}</h3>
                <p>${libro.descripcion ? escapeHTML(libro.descripcion) : "<em>Sin descripción</em>"}</p>
            </div>
            <div class="libro-acciones">
                <button type="button" class="btn ${estaDisponible ? "btn-primary" : "btn-success"}"
                    onclick="cambiarEstadoLibro('${libroId}', ${estaDisponible})">
                    <i class="fa-solid ${estaDisponible ? "fa-rotate-left" : "fa-check"}"></i>
                    ${estaDisponible ? "Prestar" : "Marcar Disponible"}
                </button>
                <button type="button" class="btn btn-danger" title="Eliminar"
                    onclick="eliminarLibro('${libroId}')">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </div>
        `;
        contenedorLibros.appendChild(card);
    });
}

function mostrarCargando(mostrar) {
    if (mostrar) {
        loadingSpinner.classList.remove("hidden");
    } else {
        loadingSpinner.classList.add("hidden");
    }
}

function mostrarError(mensaje) {
    errorMessage.textContent = mensaje;
    errorMessage.classList.remove("hidden");
}

function ocultarError() {
    errorMessage.classList.add("hidden");
}

function escapeHTML(str) {
    return String(str).replace(/[&<>'"]/g,
        tag => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[tag] || tag)
    );
}