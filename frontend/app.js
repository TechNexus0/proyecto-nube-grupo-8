const API_URL = "https://proyecto-nube-grupo-8.onrender.com/libros";
const API_ALIADO_URL = "https://globalspeak-ix8p.onrender.com/matriculas";
const FALLBACK_IMG = "https://via.placeholder.com/300x180?text=Sin+Imagen";

const seccionFormulario = document.getElementById("seccion-formulario");
const seccionCatalogo = document.getElementById("seccion-catalogo");
const formLibro = document.getElementById("form-libro");
const inputTitulo = document.getElementById("titulo");
const inputAutor = document.getElementById("autor");
const inputCodigoIsbn = document.getElementById("codigo-isbn");
const inputImagenUrl = document.getElementById("imagen-url");
const inputPrestado = document.getElementById("prestado");
const previewImg = document.getElementById("preview-img");
const btnAbrirFormulario = document.getElementById("btn-abrir-formulario");
const btnCancelar = document.getElementById("btn-cancelar");

const contenedorLibros = document.getElementById("contenedor-libros");
const loadingSpinner = document.getElementById("loading-spinner");
const errorMessage = document.getElementById("error-message");
const contadorLibros = document.getElementById("contador-libros");
const contadorFiltrados = document.getElementById("contador-filtrados");
const tituloVista = document.getElementById("titulo-vista");
const botonesFiltro = document.querySelectorAll(".nav-btn[data-filtro]");

let todosLosRegistros = [];
let filtroActual = "todos";

document.addEventListener("DOMContentLoaded", () => {
  setEstadoFormulario(false);
  obtenerLibros();
});

formLibro.addEventListener("submit", crearLibro);
btnAbrirFormulario.addEventListener("click", () => setEstadoFormulario(true));
btnCancelar.addEventListener("click", () => setEstadoFormulario(false));

inputImagenUrl.addEventListener("input", () => {
  const url = inputImagenUrl.value.trim();
  previewImg.src = url || FALLBACK_IMG;
});

botonesFiltro.forEach((btn) => {
  btn.addEventListener("click", () => {
    filtroActual = btn.dataset.filtro;
    botonesFiltro.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    setEstadoFormulario(false);
    actualizarEncabezadoVista();
    renderizarLibros();
  });
});

function setEstadoFormulario(habilitado) {
  const controles = formLibro.querySelectorAll("input, button");
  controles.forEach((el) => {
    el.disabled = !habilitado;
  });

  if (habilitado) {
    seccionFormulario.classList.remove("oculto");
    seccionFormulario.setAttribute("aria-hidden", "false");
    seccionCatalogo.classList.add("oculto");
  } else {
    formLibro.reset();
    previewImg.src = FALLBACK_IMG;
    seccionFormulario.classList.add("oculto");
    seccionFormulario.setAttribute("aria-hidden", "true");
    seccionCatalogo.classList.remove("oculto");
  }
}

function actualizarEncabezadoVista() {
  if (filtroActual === "disponibles") {
    tituloVista.textContent = "Disponibles";
  } else if (filtroActual === "prestados") {
    tituloVista.textContent = "En Préstamo";
  } else {
    tituloVista.textContent = "Estantería";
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

    todosLosRegistros = await respuesta.json();
    renderizarLibros();
  } catch (error) {
    console.error(error);
    mostrarError(
      "No se pudo conectar con el servidor Backend o la base de datos.",
    );
  } finally {
    mostrarCargando(false);
  }
}

async function crearLibro(e) {
  e.preventDefault();

  const nuevoLibro = {
    titulo: inputTitulo.value.trim(),
    autor: inputAutor.value.trim(),
    codigo_isbn: inputCodigoIsbn.value.trim(),
    imagen_url: inputImagenUrl.value.trim(),
    prestado: inputPrestado.checked,
  };

  try {
    const respuesta = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(nuevoLibro),
    });

    if (!respuesta.ok) {
      const dataError = await respuesta.json().catch(() => ({}));
      const detalle = Array.isArray(dataError.detail)
        ? dataError.detail.map((err) => err.msg).join(", ")
        : dataError.detail || "Error al guardar el libro";
      throw new Error(detalle);
    }

    setEstadoFormulario(false);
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
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prestado: !estadoActual,
      }),
    });

    if (!respuesta.ok) {
      throw new Error("Error al actualizar el libro");
    }

    await obtenerLibros();
  } catch (error) {
    console.error(error);
    alert("No se pudo actualizar el estado del libro.");
  }
}

async function eliminarLibro(id) {
  if (!confirm("¿Está seguro de eliminar este libro permanentemente?")) return;

  try {
    const respuesta = await fetch(`${API_URL}/${id}`, {
      method: "DELETE",
    });

    if (!respuesta.ok) {
      throw new Error("Error al eliminar el libro");
    }

    await obtenerLibros();
  } catch (error) {
    console.error(error);
    alert("No se pudo eliminar el libro.");
  }
}

function obtenerLibrosFiltrados() {
  if (filtroActual === "disponibles") {
    return todosLosRegistros.filter((libro) => !Boolean(libro.prestado));
  }
  if (filtroActual === "prestados") {
    return todosLosRegistros.filter((libro) => Boolean(libro.prestado));
  }
  return todosLosRegistros;
}

function renderizarLibros() {
  const totalGeneral = todosLosRegistros.length;
  const filtrados = obtenerLibrosFiltrados();

  contadorLibros.textContent = `${totalGeneral} Libro${totalGeneral !== 1 ? "s" : ""}`;
  contadorFiltrados.textContent = `Mostrando ${filtrados.length}`;

  contenedorLibros.innerHTML = "";

  if (filtrados.length === 0) {
    contenedorLibros.innerHTML = `
            <div class="empty-state">
                <p>No hay libros para mostrar en esta vista.</p>
            </div>
        `;
    return;
  }

  filtrados.forEach((libro) => {
    const libroId = libro._id ?? libro.id;
    const estaPrestado = Boolean(libro.prestado);
    const estaDisponible = !estaPrestado;

    const card = document.createElement("article");
    card.className = `libro-card ${estaDisponible ? "disponible" : ""}`;

    card.innerHTML = `
            <img
                src="${escapeHTML(libro.imagen_url)}"
                alt="${escapeHTML(libro.titulo)}"
                onerror="this.src='${FALLBACK_IMG}'"
            />
            <div class="libro-body">
                <div class="libro-info">
                    <div class="card-top">
                        <span class="estado-tag ${estaDisponible ? "ok" : "prestado"}">
                            ${estaDisponible ? "Disponible" : "En préstamo"}
                        </span>
                    </div>
                    <h3>${escapeHTML(libro.titulo)}</h3>
                    <p><strong>Autor:</strong> ${escapeHTML(libro.autor)}</p>
                    <p><strong>ISBN:</strong> ${escapeHTML(libro.codigo_isbn)}</p>
                </div>
                <div class="libro-acciones">
                    <button type="button" class="btn ${estaDisponible ? "btn-primary" : "btn-success"}"
                        onclick="cambiarEstadoLibro('${libroId}', ${estaPrestado})">
                        ${estaDisponible ? "Prestar" : "Marcar Disponible"}
                    </button>
                    <button type="button" class="btn btn-danger"
                        onclick="eliminarLibro('${libroId}')">
                        Eliminar
                    </button>
                </div>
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
  return String(str).replace(
    /[&<>'"]/g,
    (tag) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[
        tag
      ] || tag,
  );
}
// =========================================================================
// CONSUMO DE API EXTERNA (INTEROPERABILIDAD ENTRE SERVICIOS)
// =========================================================================
async function cargarServiciosAliados() {
  const contenedorAliados = document.getElementById("contenedor-aliados");
  const estadoAliados = document.getElementById("estado-aliados");

  if (!contenedorAliados || !estadoAliados) return;

  estadoAliados.style.display = "block";
  estadoAliados.textContent =
    "Consultando catálogo en vivo del servidor aliado...";
  contenedorAliados.innerHTML = "";

  try {
    const respuesta = await fetch(API_ALIADO_URL);

    if (!respuesta.ok) {
      throw new Error(
        `El servidor aliado respondió con estado HTTP ${respuesta.status}`,
      );
    }

    const datosExternos = await respuesta.json();

    if (!Array.isArray(datosExternos) || datosExternos.length === 0) {
      estadoAliados.textContent =
        "El servicio aliado está en línea, pero aún no tiene registros publicados.";
      return;
    }

    estadoAliados.style.display = "none";

    const muestraAliados = datosExternos.slice(0, 20);

    muestraAliados.forEach((cursos) => {
      const titulo =
        cursos.estudiante ||
        cursos.producto ||
        cursos.titulo ||
        cursos.destino ||
        "Servicio Aliado";
      const detalle =
        cursos.idioma_nivel ||
        cursos.marca ||
        cursos.especie ||
        cursos.descripcion ||
        "Disponible en red";
      const valor =
        cursos.valor_curso ||
        cursos.precio_unitario ||
        cursos.valor_mensual ||
        cursos.canon_arriendo ||
        "";
      const imagen =
        cursos.imagen_url ||
        "https://via.placeholder.com/300x180?text=Servicio+Aliado";

      const tarjeta = document.createElement("article");
      tarjeta.className = "card tarjeta-aliada";
      tarjeta.innerHTML = `
                <span class="etiqueta-origen">Aliado Externo</span>
                <img src="${imagen}" alt="${titulo}" class="card-img"
                     onerror="this.src='https://via.placeholder.com/300x180?text=Sin+Imagen'">
                <div class="card-body">
                    <h3>${titulo}</h3>
                    <p>${detalle}</p>
                    ${valor ? `<p class="precio"><strong>Valor:</strong> $${valor}</p>` : ""}
                </div>
            `;
      contenedorAliados.appendChild(tarjeta);
    });
  } catch (error) {
    console.error("Error de interoperabilidad con API aliada:", error);
    estadoAliados.style.display = "block";
    estadoAliados.innerHTML = `
            No fue posible cargar los servicios aliados en este momento
            (el servidor externo puede estar iniciando).
            <br><small>Detalle técnico: ${error.message}</small>
        `;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  Promise.all([cargarCatalogoPropio(), cargarServiciosAliados()]);
});
document.addEventListener("DOMContentLoaded", () => {
  obtenerRegistrosPropios();
  cargarServiciosAliados();
});

const btnRecargarAliados = document.getElementById("btn-recargar-aliados");
if (btnRecargarAliados) {
  btnRecargarAliados.addEventListener("click", cargarServiciosAliados);
}
