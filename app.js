const BLOQUES = {
  A: [
    { id: "a001025", nombre: "A 001-025", datos: window.a001025 || [] },
    { id: "a026050", nombre: "A 026-050", datos: window.a026050 || [] },
    { id: "a051077", nombre: "A 051-077", datos: window.a051077 || [] },
  ],
  B: [
    { id: "b001025", nombre: "B 001-025", datos: window.b001025 || [] },
    { id: "b026050", nombre: "B 026-050", datos: window.b026050 || [] },
    { id: "b051077", nombre: "B 051-077", datos: window.b051077 || [] },
  ],
  C: [
    { id: "c001025", nombre: "C 001-025", datos: window.c001025 || [] },
    { id: "c026050", nombre: "C 026-050", datos: window.c026050 || [] },
    { id: "c051075", nombre: "C 051-075", datos: window.c051075 || [] },
    { id: "c076100", nombre: "C 076-100", datos: window.c076100 || [] },
    { id: "c101125", nombre: "C 101-125", datos: window.c101125 || [] },
    { id: "c126150", nombre: "C 126-150", datos: window.c126150 || [] },
    { id: "c151175", nombre: "C 151-175", datos: window.c151175 || [] },
    { id: "c176200", nombre: "C 176-200", datos: window.c176200 || [] },
    { id: "c201225", nombre: "C 201-225", datos: window.c201225 || [] },
    { id: "c226250", nombre: "C 226-250", datos: window.c226250 || [] },
    { id: "c251275", nombre: "C 251-275", datos: window.c251275 || [] },
    { id: "c276283", nombre: "C 276-283", datos: window.c276283 || [] },
  ]
};

const ANULADAS = new Set(["B-61", "B-74", "C-95"]);
const STORAGE_FALLADAS = "gas_preguntas_falladas_v1";

let bancoPreguntas = [];
let preguntasSesion = [];
let indiceActual = 0;
let modo = "practica";
let respuestasUsuario = [];
let respondida = false;
let sesionFalladas = false;

const $ = (id) => document.getElementById(id);

function normalizarPregunta(p) {
  const letras = ["a", "b", "c", "d", "e", "f"];
  const categoria = obtenerCategoria(p);
  const key = `${categoria}-${p.numero}`;
  const respuestas = (p.respuestas || []).map((r, i) => {
    if (typeof r === "string") return { id: letras[i], texto: r };
    return { id: r.id || letras[i], texto: r.texto || "" };
  });

  let correcta = p.correcta;
  if (typeof correcta === "number") correcta = letras[correcta];
  if (correcta === undefined || correcta === null) correcta = "";

  return { ...p, categoria, key, respuestas, correcta: String(correcta).toLowerCase() };
}

function obtenerCategoria(p) {
  const grupo = String(p.grupo || "").toUpperCase();
  if (grupo.includes("CATEGORIA A") || grupo.includes("CATEGORÍA A")) return "A";
  if (grupo.includes("CATEGORIA B") || grupo.includes("CATEGORÍA B")) return "B";
  if (grupo.includes("CATEGORIA C") || grupo.includes("CATEGORÍA C")) return "C";
  const tema = String(p.tema || "").trim().toUpperCase();
  return tema.charAt(0) || "?";
}

function esAnulada(p) {
  return p.anulada === true || ANULADAS.has(p.key);
}

function todasLasPreguntas() {
  return Object.values(BLOQUES)
    .flat()
    .flatMap((b) => b.datos)
    .map(normalizarPregunta)
    .filter((p) => !esAnulada(p));
}

function cargarInicio() {
  bancoPreguntas = todasLasPreguntas();

  const categoria = $("categoria");
  categoria.innerHTML = "";

  ["A", "B", "C", "TODO"].forEach((cat) => {
    const option = document.createElement("option");
    option.value = cat;
    option.textContent = cat === "TODO" ? "Todas las categorías" : `Categoría ${cat}`;
    categoria.appendChild(option);
  });

  categoria.onchange = cargarBloques;
  $("btn-empezar").onclick = empezar;
  $("btn-falladas").onclick = empezarFalladas;
  $("btn-vaciar-falladas").onclick = vaciarFalladas;
  $("btn-salir").onclick = volverMenu;
  $("btn-repetir").onclick = volverMenu;
  $("btn-siguiente").onclick = siguiente;

  cargarBloques();
  pintarResumenBloques();
  actualizarResumenFalladas();
}

function cargarBloques() {
  const cat = $("categoria").value;
  const bloque = $("bloque");
  bloque.innerHTML = "";

  if (cat === "TODO") {
    const optionTodo = document.createElement("option");
    optionTodo.value = "todo";
    optionTodo.textContent = `Todos los bloques (${bancoPreguntas.length} preguntas)`;
    bloque.appendChild(optionTodo);
    bloque.disabled = true;
    $("btn-empezar").disabled = bancoPreguntas.length === 0;
    return;
  }

  bloque.disabled = false;
  const bloques = BLOQUES[cat] || [];
  const conPreguntas = bloques.map((b) => ({
    ...b,
    validas: b.datos.map(normalizarPregunta).filter((p) => !esAnulada(p))
  })).filter((b) => b.validas.length > 0);

  const totalCategoria = conPreguntas.reduce((acc, b) => acc + b.validas.length, 0);
  const optionTodo = document.createElement("option");
  optionTodo.value = "todo";
  optionTodo.textContent = conPreguntas.length ? `Todos los bloques (${totalCategoria} preguntas)` : "Sin bloques cargados";
  bloque.appendChild(optionTodo);

  conPreguntas.forEach((b) => {
    const option = document.createElement("option");
    option.value = b.id;
    option.textContent = `${b.nombre} (${b.validas.length} preguntas)`;
    bloque.appendChild(option);
  });

  $("btn-empezar").disabled = conPreguntas.length === 0;
}

function pintarResumenBloques() {
  const resumen = ["A", "B", "C"].map((cat) => {
    const total = bancoPreguntas.filter((p) => p.categoria === cat).length;
    return `Categoría ${cat}: ${total}`;
  }).join(" · ");
  $("resumen-bloques").textContent = `${resumen} · Total: ${bancoPreguntas.length}`;
}

function empezar() {
  const cat = $("categoria").value;
  const bloqueSeleccionado = $("bloque").value;
  modo = $("modo").value;
  sesionFalladas = false;

  if (cat === "TODO") {
    preguntasSesion = [...bancoPreguntas];
  } else {
    const bloques = BLOQUES[cat] || [];
    const elegidos = bloqueSeleccionado === "todo"
      ? bloques
      : bloques.filter((b) => b.id === bloqueSeleccionado);

    preguntasSesion = elegidos
      .flatMap((b) => b.datos)
      .map(normalizarPregunta)
      .filter((p) => !esAnulada(p));
  }

  prepararSesion();
}

function empezarFalladas() {
  const keysFalladas = obtenerFalladas();
  preguntasSesion = bancoPreguntas.filter((p) => keysFalladas.includes(p.key));
  modo = "practica";
  sesionFalladas = true;

  if (preguntasSesion.length === 0) {
    alert("No hay preguntas falladas guardadas.");
    return;
  }

  prepararSesion();
}

function prepararSesion() {
  if (modo === "examen") preguntasSesion = mezclarArray(preguntasSesion);
  else preguntasSesion = ordenarPorCategoriaYNumero(preguntasSesion);

  indiceActual = 0;
  respuestasUsuario = [];

  mostrarPantalla("test");
  mostrarPregunta();
}

function ordenarPorCategoriaYNumero(lista) {
  const orden = { A: 1, B: 2, C: 3 };
  return [...lista].sort((a, b) => {
    const cat = (orden[a.categoria] || 99) - (orden[b.categoria] || 99);
    if (cat !== 0) return cat;
    return Number(a.numero) - Number(b.numero);
  });
}

function mezclarArray(lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

function mostrarPregunta() {
  respondida = false;
  const p = preguntasSesion[indiceActual];

  $("contador").textContent = `Pregunta ${indiceActual + 1} de ${preguntasSesion.length}`;
  $("meta-pregunta").textContent = `${p.grupo} · Ref ${p.numero} · ${p.tema}${sesionFalladas ? " · Repaso falladas" : ""}`;
  $("pregunta").innerHTML = p.texto;
  $("mensaje").className = "mensaje oculto";
  $("mensaje").textContent = "";
  $("btn-siguiente").classList.add("oculto");
  $("btn-siguiente").textContent = indiceActual === preguntasSesion.length - 1 ? "Finalizar" : "Siguiente";

  const cont = $("respuestas");
  cont.innerHTML = "";

  p.respuestas.forEach((r) => {
    const btn = document.createElement("button");
    btn.className = "respuesta";
    btn.innerHTML = `<strong>${String(r.id).toUpperCase()}.</strong> ${r.texto}`;
    btn.onclick = () => seleccionarRespuesta(String(r.id).toLowerCase(), btn);
    cont.appendChild(btn);
  });
}

function seleccionarRespuesta(idRespuesta, boton) {
  if (respondida) return;

  const p = preguntasSesion[indiceActual];
  respondida = true;
  respuestasUsuario[indiceActual] = idRespuesta;

  const botones = [...document.querySelectorAll(".respuesta")];
  botones.forEach((b) => b.disabled = true);

  const acertada = idRespuesta === p.correcta;

  if (!acertada) guardarFallada(p.key);

  if (modo === "practica") {
    botones.forEach((b, i) => {
      const id = String(p.respuestas[i].id).toLowerCase();
      if (id === p.correcta) b.classList.add("correcta");
      if (id === idRespuesta && idRespuesta !== p.correcta) b.classList.add("fallada");
    });

    if (acertada) {
      mostrarMensaje("Correcto", "ok");
    } else {
      mostrarMensaje(`Incorrecto. Correcta: ${String(p.correcta).toUpperCase()}`, "ko");
    }
  } else {
    boton.classList.add("seleccionada");
  }

  actualizarResumenFalladas();
  $("btn-siguiente").classList.remove("oculto");
}

function mostrarMensaje(texto, tipo) {
  const msg = $("mensaje");
  msg.textContent = texto;
  msg.className = `mensaje ${tipo}`;
}

function siguiente() {
  if (indiceActual < preguntasSesion.length - 1) {
    indiceActual++;
    mostrarPregunta();
  } else {
    finalizar();
  }
}

function finalizar() {
  let aciertos = 0;
  let fallos = 0;
  let sinResponder = 0;

  preguntasSesion.forEach((p, i) => {
    const resp = respuestasUsuario[i];
    if (!resp) sinResponder++;
    else if (resp === p.correcta) aciertos++;
    else fallos++;
  });

  const total = preguntasSesion.length;
  const porcentaje = total ? Math.round((aciertos / total) * 100) : 0;
  $("resultado-final").innerHTML = `
    <strong>Aciertos:</strong> ${aciertos} / ${total}<br>
    <strong>Fallos:</strong> ${fallos}<br>
    <strong>Sin responder:</strong> ${sinResponder}<br>
    <strong>Porcentaje:</strong> ${porcentaje}%<br>
    <strong>Falladas guardadas:</strong> ${obtenerFalladas().length}
  `;

  pintarRevision();
  mostrarPantalla("final");
}

function pintarRevision() {
  const revision = $("revision");
  revision.innerHTML = "";

  preguntasSesion.forEach((p, i) => {
    const resp = respuestasUsuario[i] || "-";
    const ok = resp === p.correcta;

    const div = document.createElement("div");
    div.className = `item-revision ${ok ? "ok" : "ko"}`;
    div.innerHTML = `
      <strong>${p.tema} · Ref ${p.numero}</strong><br>
      Tu respuesta: ${String(resp).toUpperCase()}<br>
      Correcta: ${String(p.correcta).toUpperCase()}
    `;
    revision.appendChild(div);
  });
}

function obtenerFalladas() {
  try {
    const datos = JSON.parse(localStorage.getItem(STORAGE_FALLADAS) || "[]");
    return Array.isArray(datos) ? datos : [];
  } catch {
    return [];
  }
}

function guardarFallada(key) {
  const falladas = obtenerFalladas();
  if (!falladas.includes(key)) {
    falladas.push(key);
    localStorage.setItem(STORAGE_FALLADAS, JSON.stringify(falladas));
  }
}

function vaciarFalladas() {
  if (!confirm("¿Seguro que quieres vaciar las preguntas falladas?")) return;
  localStorage.removeItem(STORAGE_FALLADAS);
  actualizarResumenFalladas();
}

function actualizarResumenFalladas() {
  const falladasValidas = obtenerFalladas().filter((key) => bancoPreguntas.some((p) => p.key === key));
  localStorage.setItem(STORAGE_FALLADAS, JSON.stringify(falladasValidas));
  $("resumen-falladas").textContent = falladasValidas.length;
  $("btn-falladas").disabled = falladasValidas.length === 0;
}

function volverMenu() {
  mostrarPantalla("inicio");
  cargarBloques();
  pintarResumenBloques();
  actualizarResumenFalladas();
}

function mostrarPantalla(nombre) {
  $("pantalla-inicio").classList.toggle("oculto", nombre !== "inicio");
  $("pantalla-test").classList.toggle("oculto", nombre !== "test");
  $("pantalla-final").classList.toggle("oculto", nombre !== "final");
}

cargarInicio();
