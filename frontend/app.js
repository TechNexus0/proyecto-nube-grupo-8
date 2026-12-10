const BASE_URL = "https://proyecto-nube-grupo-8.onrender.com";
const API_URL = `${BASE_URL}/libros`;
const API_HISTORIAL_URL = `${BASE_URL}/historial_lectores`;
const API_STATS_URL = `${BASE_URL}/estadisticas`;
const API_ALIADO_URL = "https://globalspeak-ix8p.onrender.com/matriculas";
const FALLBACK_IMG = "https://via.placeholder.com/300x180?text=Sin+Imagen";
const CLAVE_ADMIN = "equipodinamita";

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

// Controles opcionales / de gestión / colección 2 / estadísticas
const btnModoAdmin = document.getElementById("btn-modo-admin");
const btnCerrarAdmin = document.getElementById("btn-cerrar-admin");
const panelesAdmin = document.querySelectorAll(".solo-admin");
const panelEstadisticas = document.getElementById("panel-estadisticas");

const formHistorial = document.getElementById("form-historial");
const selectLibroHistorial = document.getElementById("historial-libro-id");
const inputLector = document.getElementById("historial-lector");
const inputFechaDevolucion = document.getElementById(
  "historial-fecha-devolucion",
);
const listaHistorial = document.getElementById("lista-historial");

let todosLosRegistros = [];
let filtroActual = "todos";
let esModoAdmin = false;

document.addEventListener("DOMContentLoaded", async () => {
  aplicarEstadoModoAdmin();
  setEstadoFormulario(false);

  await Promise.all([
    obtenerLibros(),
    obtenerHistorial(),
    obtenerEstadisticas(),
    cargarServiciosAliados(),
  ]);
});

if (btnModoAdmin) {
  btnModoAdmin.addEventListener("click", activarModoAdmin);
}

if (btnCerrarAdmin) {
  btnCerrarAdmin.addEventListener("click", desactivarModoAdmin);
}

formLibro.addEventListener("submit", crearLibro);
btnAbrirFormulario.addEventListener("click", () => {
  if (!esModoAdmin) return;
  setEstadoFormulario(true);
});
btnCancelar.addEventListener("click", () => setEstadoFormulario(false));

if (formHistorial) {
  formHistorial.addEventListener("submit", crearHistorial);
}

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

function activarModoAdmin() {
  const clave = prompt("Ingrese la clave de administración:");
  if (clave === null) return;

  if (clave.trim() === CLAVE_ADMIN) {
    esModoAdmin = true;
    aplicarEstadoModoAdmin();
    obtenerEstadisticas();
    renderizarLibros();
  } else {
    alert("Clave incorrecta.");
  }
}

function desactivarModoAdmin() {
  esModoAdmin = false;
  setEstadoFormulario(false);
  aplicarEstadoModoAdmin();
  renderizarLibros();
}

function aplicarEstadoModoAdmin() {
  panelesAdmin.forEach((el) => {
    el.classList.toggle("oculto", !esModoAdmin);
  });

  if (btnAbrirFormulario) {
    btnAbrirFormulario.disabled = !esModoAdmin;
    btnAbrirFormulario.classList.toggle("oculto", !esModoAdmin);
  }

  if (btnModoAdmin) {
    btnModoAdmin.classList.toggle("oculto", esModoAdmin);
  }

  if (btnCerrarAdmin) {
    btnCerrarAdmin.classList.toggle("oculto", !esModoAdmin);
  }
}

function setEstadoFormulario(habilitado) {
  const puedeAbrir = habilitado && esModoAdmin;
  const controles = formLibro.querySelectorAll("input, button");
  controles.forEach((el) => {
    el.disabled = !puedeAbrir;
  });

  if (puedeAbrir) {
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
    poblarSelectLibros();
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

function poblarSelectLibros() {
  if (!selectLibroHistorial) return;

  selectLibroHistorial.innerHTML =
    '<option value="">Seleccione un libro...</option>' +
    todosLosRegistros
      .map((libro) => {
        const id = libro._id ?? libro.id;
        return `<option value="${escapeHTML(id)}">${escapeHTML(libro.titulo)} (${escapeHTML(libro.codigo_isbn)})</option>`;
      })
      .join("");
}

async function crearLibro(e) {
  e.preventDefault();
  if (!esModoAdmin) return;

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
    await Promise.all([obtenerLibros(), obtenerEstadisticas()]);
  } catch (error) {
    alert(`Atención: ${error.message}`);
  }
}

async function cambiarEstadoLibro(id, estadoActual) {
  if (!esModoAdmin) return;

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
      const dataError = await respuesta.json().catch(() => ({}));
      throw new Error(dataError.detail || "Error al actualizar el libro");
    }

    await Promise.all([obtenerLibros(), obtenerEstadisticas()]);
  } catch (error) {
    console.error(error);
    alert(error.message || "No se pudo actualizar el estado del libro.");
  }
}

async function eliminarLibro(id) {
  if (!esModoAdmin) return;
  if (!confirm("¿Está seguro de eliminar este libro permanentemente?")) return;

  try {
    const respuesta = await fetch(`${API_URL}/${id}`, {
      method: "DELETE",
    });

    if (!respuesta.ok) {
      const dataError = await respuesta.json().catch(() => ({}));
      throw new Error(dataError.detail || "Error al eliminar el libro");
    }

    await Promise.all([obtenerLibros(), obtenerEstadisticas()]);
  } catch (error) {
    console.error(error);
    alert(error.message || "No se pudo eliminar el libro.");
  }
}

async function obtenerHistorial() {
  if (!listaHistorial) return;

  try {
    const respuesta = await fetch(API_HISTORIAL_URL);
    if (!respuesta.ok) {
      throw new Error(`Error al consultar historial: ${respuesta.status}`);
    }

    const registros = await respuesta.json();
    renderizarHistorial(registros);
  } catch (error) {
    console.error(error);
  }
}

function renderizarHistorial(registros) {
  if (!listaHistorial) return;
  listaHistorial.innerHTML = "";

  if (!Array.isArray(registros) || registros.length === 0) {
    listaHistorial.innerHTML = "<li>Sin movimientos registrados.</li>";
    return;
  }

  registros.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = `Lector: ${item.lector} | Libro ID: ${item.libro_id} | Devolución: ${item.fecha_devolucion}`;
    listaHistorial.appendChild(li);
  });
}

async function crearHistorial(e) {
  e.preventDefault();
  if (!esModoAdmin) return;

  const payload = {
    libro_id: selectLibroHistorial.value.trim(),
    lector: inputLector.value.trim(),
    fecha_devolucion: inputFechaDevolucion.value.trim(),
  };

  try {
    const respuesta = await fetch(API_HISTORIAL_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!respuesta.ok) {
      const dataError = await respuesta.json().catch(() => ({}));
      const detalle = Array.isArray(dataError.detail)
        ? dataError.detail.map((err) => err.msg).join(", ")
        : dataError.detail || "Error al registrar en historial";
      throw new Error(detalle);
    }

    formHistorial.reset();
    await Promise.all([obtenerHistorial(), obtenerEstadisticas()]);
  } catch (error) {
    alert(`Atención: ${error.message}`);
  }
}

async function obtenerEstadisticas() {
  try {
    const respuesta = await fetch(API_STATS_URL);
    if (!respuesta.ok) {
      throw new Error(`Error al consultar estadísticas: ${respuesta.status}`);
    }

    const stats = await respuesta.json();
    renderizarEstadisticas(stats);
  } catch (error) {
    console.error(error);
  }
}

function renderizarEstadisticas(stats) {
  if (!panelEstadisticas || !stats) return;

  panelEstadisticas.innerHTML = `
    <span>Catálogo: ${stats.total_catalogo ?? 0}</span>
    <span>Disponibles: ${stats.activos_disponibles ?? 0}</span>
    <span>Prestados: ${stats.inactivos_agotados ?? 0}</span>
    <span>Operaciones: ${stats.total_operaciones ?? 0}</span>
  `;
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

    const accionesHTML = esModoAdmin
      ? `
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
      `
      : "";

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
        ${accionesHTML}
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

const btnRecargarAliados = document.getElementById("btn-recargar-aliados");
if (btnRecargarAliados) {
  btnRecargarAliados.addEventListener("click", cargarServiciosAliados);
}
