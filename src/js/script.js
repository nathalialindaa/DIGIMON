const API_URL = "https://digi-api.com/api/v1/digimon";

const grid = document.getElementById("digimonGrid");
const gridPopulares = document.getElementById("digimonPopulares");
const pesquisa = document.getElementById("pesquisa");
const ordenacaoDigimons = document.getElementById("ordenacaoDigimons");
const filtroNivel = document.getElementById("filtroNivel");
const filtroTipoReal = document.getElementById("filtroTipoReal");

const cacheNiveis = new Map();
const cacheTiposReais = new Map();
const cacheInformacoesHover = new Map();

const DIGIMONS_POR_PAGINA = 100;

let todosDigimons = [];
let digimonsFiltrados = [];
let digimonsDoTipo = [];
let digimonsDoTipoReal = [];

let paginaAtual = 1;
let totalPaginas = 1;

let tipoAtual = null;
let tipoRealAtual = null;
let textoPesquisa = "";
let nivelAtual = null;
let digimonsDoNivel = [];

let ordenacaoAtual = "id";

let detalhesCache = new Map();
let solicitacaoFiltro = 0;


// CARREGAR TODOS OS DIGIMONS

async function carregarDigimons() {
  try {
    grid.innerHTML = `
      <div class="carregando">
        Carregando Digimons...
      </div>
    `;

    todosDigimons = [];

    let proximaPagina = `${API_URL}?page=0&pageSize=100`;
    const paginasVisitadas = new Set();

    while (proximaPagina) {
      if (paginasVisitadas.has(proximaPagina)) {
        throw new Error("A API repetiu uma página.");
      }

      paginasVisitadas.add(proximaPagina);

      const resposta = await fetch(proximaPagina);

      if (!resposta.ok) {
        throw new Error("Erro ao acessar a API.");
      }

      const dados = await resposta.json();

      if (!Array.isArray(dados.content)) {
        throw new Error("Formato de resposta inesperado da API.");
      }

      if (dados.content.length === 0) {
        break;
      }

      todosDigimons.push(...dados.content);

      grid.innerHTML = `
        <div class="carregando">
          Carregando Digimons...
          <br><br>
          ${todosDigimons.length} carregados
        </div>
      `;

      proximaPagina = dados.pageable?.nextPage || null;
    }

    if (todosDigimons.length === 0) {
      throw new Error("A API não retornou Digimons.");
    }

    digimonsFiltrados = ordenarDigimons(todosDigimons);

    totalPaginas = Math.ceil(
      digimonsFiltrados.length / DIGIMONS_POR_PAGINA
    );

    console.log("TOTAL DE DIGIMONS:", todosDigimons.length);

    carregarDestaques();
    mostrarPagina();

  } catch (erro) {
    console.error("Erro ao carregar Digimons:", erro);

    grid.innerHTML = `
      <div class="erro">
        <h3>Erro ao carregar os Digimons</h3>
        <p>Verifique sua conexão com a internet e tente novamente.</p>
      </div>
    `;

    if (gridPopulares) {
      gridPopulares.innerHTML = `
        <div class="erro">
          Não foi possível carregar os destaques.
        </div>
      `;
    }
  }
}


// DIGIMONS EM DESTAQUE

function carregarDestaques() {
  if (!gridPopulares) return;

  const nomesDestaques = [
    "Agumon",
    "Gabumon",
    "Patamon",
    "Gatomon",
    "Tentomon",
    "Veemon",
  ];

  const destaques = nomesDestaques
    .map(function (nome) {
      return todosDigimons.find(function (digimon) {
        return digimon.name.toLowerCase() === nome.toLowerCase();
      });
    })
    .filter(Boolean);

  if (destaques.length < 6) {
    todosDigimons.forEach(function (digimon) {
      if (
        destaques.length < 6 &&
        !destaques.some((item) => item.id === digimon.id)
      ) {
        destaques.push(digimon);
      }
    });
  }

  mostrarDigimons(gridPopulares, destaques);
}


// ORDENAR DIGIMONS

function ordenarDigimons(lista) {
  const copia = [...lista];

  function obterRelease(digimon) {
    const data = releasesDigimons[digimon.name];

    if (!data) return null;

    const dataConvertida = new Date(data + "T00:00:00");

    if (Number.isNaN(dataConvertida.getTime())) {
      return null;
    }

    return dataConvertida.getTime();
  }

  if (ordenacaoAtual === "az") {
    copia.sort((a, b) =>
      a.name.localeCompare(b.name, "pt-BR", {
        sensitivity: "base"
      })
    );

  } else if (ordenacaoAtual === "tipo") {
    copia.sort((a, b) => {
      const tipoA = (cacheTiposReais.get(a.id) || []).join(", ");
      const tipoB = (cacheTiposReais.get(b.id) || []).join(", ");

      const comparacao = tipoA.localeCompare(tipoB, "pt-BR", {
        sensitivity: "base"
      });

      return comparacao || a.name.localeCompare(b.name, "pt-BR");
    });

  } else if (
    ordenacaoAtual === "releaseAsc" ||
    ordenacaoAtual === "releaseDesc"
  ) {
    copia.sort((a, b) => {
      const dataA = obterRelease(a);
      const dataB = obterRelease(b);

      // Digimons sem data ficam no final.
      if (dataA === null && dataB === null) {
        return a.name.localeCompare(b.name, "pt-BR");
      }

      if (dataA === null) return 1;
      if (dataB === null) return -1;

      if (dataA === dataB) {
        return a.name.localeCompare(b.name, "pt-BR");
      }

      return ordenacaoAtual === "releaseAsc"
        ? dataA - dataB
        : dataB - dataA;
    });

  } else {
    copia.sort((a, b) => Number(a.id) - Number(b.id));
  }

  return copia;
}

// MOSTRAR PÁGINA

function mostrarPagina() {
  const inicio = (paginaAtual - 1) * DIGIMONS_POR_PAGINA;
  const fim = inicio + DIGIMONS_POR_PAGINA;

  const digimonsDaPagina = digimonsFiltrados.slice(inicio, fim);

  mostrarDigimons(grid, digimonsDaPagina);
  mostrarPaginacao();
}


// REMOVER FUNDO BRANCO DAS IMAGENS

function removerFundoBranco(imagem) {
  if (!imagem) return;

  function processarImagem() {
    if (!imagem.naturalWidth) return;

    const canvas = document.createElement("canvas");
    const contexto = canvas.getContext("2d");

    canvas.width = imagem.naturalWidth;
    canvas.height = imagem.naturalHeight;

    contexto.drawImage(imagem, 0, 0, canvas.width, canvas.height);

    try {
      const dados = contexto.getImageData(0, 0, canvas.width, canvas.height);
      const pixels = dados.data;

      const largura = canvas.width;
      const altura = canvas.height;

      const visitados = new Uint8Array(largura * altura);
      const fila = [];

      const limiteBranco = 240;

      function adicionarPixel(x, y) {
        if (x < 0 || y < 0 || x >= largura || y >= altura) return;

        const indice = y * largura + x;

        if (visitados[indice]) return;

        const posicao = indice * 4;

        const r = pixels[posicao];
        const g = pixels[posicao + 1];
        const b = pixels[posicao + 2];

        if (r >= limiteBranco && g >= limiteBranco && b >= limiteBranco) {
          visitados[indice] = 1;
          fila.push(indice);
        }
      }

      // EXAMINAR AS BORDAS

      for (let x = 0; x < largura; x++) {
        adicionarPixel(x, 0);
        adicionarPixel(x, altura - 1);
      }

      for (let y = 0; y < altura; y++) {
        adicionarPixel(0, y);
        adicionarPixel(largura - 1, y);
      }

      // IDENTIFICAR O FUNDO CONECTADO ÀS BORDAS

      let posicaoFila = 0;

      while (posicaoFila < fila.length) {
        const indice = fila[posicaoFila++];

        const x = indice % largura;
        const y = Math.floor(indice / largura);

        const posicao = indice * 4;

        pixels[posicao + 3] = 0;

        adicionarPixel(x + 1, y);
        adicionarPixel(x - 1, y);
        adicionarPixel(x, y + 1);
        adicionarPixel(x, y - 1);
      }

      contexto.putImageData(dados, 0, 0);
      imagem.src = canvas.toDataURL("image/png");

    } catch (erro) {
      console.warn("Não foi possível remover o fundo:", erro);
    }
  }

  if (imagem.complete) {
    processarImagem();
  } else {
    imagem.addEventListener("load", processarImagem, {
      once: true,
    });
  }
}


// EFEITO NEON 3D

function adicionarEfeitoNeon3D(card, digimon) {
  card.addEventListener("pointermove", function (event) {
    if (event.pointerType !== "mouse") return;

    const retangulo = card.getBoundingClientRect();

    const x = event.clientX - retangulo.left;
    const y = event.clientY - retangulo.top;

    const centroX = retangulo.width / 2;
    const centroY = retangulo.height / 2;

    const rotacaoY = ((x - centroX) / centroX) * 10;
    const rotacaoX = ((centroY - y) / centroY) * 10;

    card.style.transform = `
      perspective(1000px)
      rotateX(${rotacaoX}deg)
      rotateY(${rotacaoY}deg)
      scale3d(1.03, 1.03, 1.03)
    `;

    card.style.setProperty("--mouse-x", `${(x / retangulo.width) * 100}%`);
    card.style.setProperty("--mouse-y", `${(y / retangulo.height) * 100}%`);
  });

  card.addEventListener("pointerleave", function () {
    card.style.transform = "";
    card.style.setProperty("--mouse-x", "50%");
    card.style.setProperty("--mouse-y", "50%");
  });

  card.addEventListener("pointerenter", function (event) {
    if (event.pointerType === "mouse") {
      carregarInformacoesHover(digimon, card);
    }
  });
}


// INFORMAÇÕES EXTRAS NO HOVER

function formatarCampo(campo, propriedade) {
  if (!campo) return "Não informado";

  const lista = Array.isArray(campo) ? campo : [campo];

  const nomes = lista
    .map(function (item) {
      if (typeof item === "string") {
        return item;
      }

      if (typeof item === "object") {
        return (
          item[propriedade]?.name ||
          item[propriedade] ||
          item.name ||
          item.level ||
          item.type ||
          item.attribute ||
          ""
        );
      }

      return "";
    })
    .filter(Boolean);

  return nomes.length ? nomes.join(", ") : "Não informado";
}


function extrairNiveis(digimon) {
  return formatarCampo(digimon.levels, "level")
    .split(", ")
    .filter(Boolean)
    .map(function (nivel) {
      return nivel.trim();
    })
    .filter(function (nivel) {
      return nivel !== "Não informado";
    });
}


async function carregarInformacoesHover(digimon, card) {
  const nivelElemento = card.querySelector(".detalhe-nivel");
  const atributoElemento = card.querySelector(".detalhe-atributo");
  const tipoElemento = card.querySelector(".detalhe-tipo");

  if (cacheInformacoesHover.has(digimon.id)) {
    const dados = await cacheInformacoesHover.get(digimon.id);

    if (!card.isConnected) return;

    preencherInformacoesHover(
      dados,
      nivelElemento,
      atributoElemento,
      tipoElemento
    );

    return;
  }

  const consulta = fetch(`${API_URL}/${digimon.id}`)
    .then(function (resposta) {
      if (!resposta.ok) {
        throw new Error("Não foi possível consultar o Digimon.");
      }

      return resposta.json();
    })
    .then(function (dados) {
      return {
        nivel: formatarCampo(dados.levels, "level"),
        atributo: formatarCampo(dados.attributes, "attribute"),
        tipo: formatarCampo(dados.types, "type"),
      };
    });

  cacheInformacoesHover.set(digimon.id, consulta);

  try {
    const dados = await consulta;

    if (!card.isConnected) return;

    preencherInformacoesHover(
      dados,
      nivelElemento,
      atributoElemento,
      tipoElemento
    );

  } catch (erro) {
    console.error("Erro ao carregar informações:", erro);

    cacheInformacoesHover.delete(digimon.id);

    if (!card.isConnected) return;

    nivelElemento.textContent = "Nível: indisponível";
    atributoElemento.textContent = "Atributo: indisponível";
    tipoElemento.textContent = "Tipo: indisponível";
  }
}


function preencherInformacoesHover(dados, nivel, atributo, tipo) {
  nivel.textContent = "Nível: " + dados.nivel;
  atributo.textContent = "Atributo: " + dados.atributo;
  tipo.textContent = "Tipo: " + dados.tipo;
}


// MOSTRAR CARDS

function mostrarDigimons(container, digimons) {
  if (!container) return;

  container.innerHTML = "";

  if (digimons.length === 0) {
    container.innerHTML = `
      <div class="erro">
        <h3>Nenhum Digimon encontrado.</h3>
        <p>Tente outra pesquisa ou classificação.</p>
      </div>
    `;

    return;
  }

  digimons.forEach(function (digimon) {
    const card = document.createElement("article");
    card.classList.add("digimon-card");

    const numero = String(digimon.id).padStart(3, "0");

    card.innerHTML = `
      <span class="numero">#${numero}</span>

      <img
        crossorigin="anonymous"
        src="${digimon.image || ""}"
        alt="${digimon.name}"
        loading="lazy"
      >

      <div class="digimon-info">
        <h3>${digimon.name}</h3>

        <div class="digimon-detalhes">
          <p class="detalhe-nivel">Nível: carregando...</p>
          <p class="detalhe-atributo">Atributo: carregando...</p>
          <p class="detalhe-tipo">Tipo: carregando...</p>
        </div>

        <button class="info-btn" data-nome="${digimon.name}">
          Ver informações
        </button>
      </div>
    `;

    container.appendChild(card);

    removerFundoBranco(card.querySelector("img"));
    adicionarEfeitoNeon3D(card, digimon);
    adicionarEventosBotoes(container);
  });
}


// PAGINAÇÃO

function mostrarPaginacao() {
  let paginacao = document.getElementById("paginacao");

  if (!paginacao) {
    paginacao = document.createElement("div");
    paginacao.id = "paginacao";

    grid.parentNode.insertBefore(paginacao, grid.nextSibling);
  }

  paginacao.innerHTML = "";

  totalPaginas = Math.ceil(
    digimonsFiltrados.length / DIGIMONS_POR_PAGINA
  );

  if (totalPaginas <= 1) {
    return;
  }

  const anterior = document.createElement("button");

  anterior.textContent = "← Anterior";
  anterior.disabled = paginaAtual === 1;

  anterior.onclick = function () {
    if (paginaAtual > 1) {
      paginaAtual--;
      mostrarPagina();
      rolarParaLista();
    }
  };

  paginacao.appendChild(anterior);

  for (let i = 1; i <= totalPaginas; i++) {
    const botao = document.createElement("button");

    botao.textContent = i;

    if (i === paginaAtual) {
      botao.classList.add("pagina-atual");
    }

    botao.onclick = function () {
      paginaAtual = i;
      mostrarPagina();
      rolarParaLista();
    };

    paginacao.appendChild(botao);
  }

  const proximo = document.createElement("button");

  proximo.textContent = "Próxima →";
  proximo.disabled = paginaAtual === totalPaginas;

  proximo.onclick = function () {
    if (paginaAtual < totalPaginas) {
      paginaAtual++;
      mostrarPagina();
      rolarParaLista();
    }
  };

  paginacao.appendChild(proximo);
}


// ROLAR ATÉ A LISTA

function rolarParaLista() {
  document.getElementById("lista").scrollIntoView({
    behavior: "smooth",
  });
}


// ABRIR INFORMAÇÕES DO DIGIMON

function adicionarEventosBotoes(container) {
  const botoes = container.querySelectorAll(".info-btn");

  botoes.forEach(function (botao) {
    botao.onclick = function () {
      const nome = botao.getAttribute("data-nome");
      const card = botao.closest(".digimon-card");

      if (card.classList.contains("girando")) {
        return;
      }

      card.classList.add("girando");
      botao.disabled = true;

      setTimeout(function () {
        window.location.href =
          "personagem.html?nome=" + encodeURIComponent(nome);
      }, 700);
    };
  });
}


// NORMALIZAR CLASSIFICAÇÕES

function normalizarTipo(tipo) {
  return String(tipo || "")
    .trim()
    .toLowerCase();
}


// EXTRAIR ATRIBUTOS (Vaccine, Virus, Data, Free etc.)

function extrairAtributos(digimon) {
  const origem = digimon.attributes || digimon.attribute || [];
  const lista = Array.isArray(origem) ? origem : [origem];

  return lista
    .map(function (item) {
      if (typeof item === "string") return normalizarTipo(item);

      const atributo =
        item?.attribute?.name ||
        item?.attribute ||
        item?.name ||
        item?.value;

      return normalizarTipo(atributo);
    })
    .filter(Boolean);
}


// OBTER ATRIBUTOS DO DIGIMON

async function obterAtributos(digimon) {
  const atributosLista = extrairAtributos(digimon);

  if (atributosLista.length > 0) {
    detalhesCache.set(digimon.id, atributosLista);
    return atributosLista;
  }

  if (detalhesCache.has(digimon.id)) {
    return detalhesCache.get(digimon.id);
  }

  const resposta = await fetch(`${API_URL}/${digimon.id}`);

  if (!resposta.ok) {
    throw new Error("Erro ao consultar " + digimon.name);
  }

  const detalhes = await resposta.json();
  const atributos = extrairAtributos(detalhes);

  detalhesCache.set(digimon.id, atributos);

  return atributos;
}


// EXTRAIR O TIPO REAL DA DIGI-API (campo types)

function extrairTiposReais(digimon) {
  const origem = digimon.types || digimon.type || [];
  const lista = Array.isArray(origem) ? origem : [origem];

  return [...new Set(
    lista
      .map(function (item) {
        if (typeof item === "string") return normalizarTipo(item);

        const tipo =
          item?.type?.name ||
          item?.type ||
          item?.name ||
          item?.value;

        return normalizarTipo(tipo);
      })
      .filter(Boolean)
  )];
}


// OBTER TIPOS REAIS DO DIGIMON

async function obterTiposReais(digimon) {
  const tiposLista = extrairTiposReais(digimon);

  if (tiposLista.length > 0) {
    cacheTiposReais.set(digimon.id, tiposLista);
    return tiposLista;
  }

  if (cacheTiposReais.has(digimon.id)) {
    return cacheTiposReais.get(digimon.id);
  }

  const resposta = await fetch(`${API_URL}/${digimon.id}`);

  if (!resposta.ok) {
    throw new Error("Erro ao consultar os tipos de " + digimon.name);
  }

  const detalhes = await resposta.json();
  const tipos = extrairTiposReais(detalhes);

  cacheTiposReais.set(digimon.id, tipos);

  return tipos;
}


// OBTER NÍVEIS DO DIGIMON

async function obterNiveis(digimon) {
  const niveis = extrairNiveis(digimon);

  if (niveis.length > 0) {
    return niveis.map(normalizarTipo);
  }

  if (cacheNiveis.has(digimon.id)) {
    return cacheNiveis.get(digimon.id);
  }

  const resposta = await fetch(`${API_URL}/${digimon.id}`);

  if (!resposta.ok) {
    throw new Error("Erro ao consultar " + digimon.name);
  }

  const detalhes = await resposta.json();

  const resultado = extrairNiveis(detalhes).map(normalizarTipo);

  cacheNiveis.set(digimon.id, resultado);

  return resultado;
}


// FILTRAR POR CLASSIFICAÇÃO (ATRIBUTO)

async function filtrarPorTipo(tipo) {
  const novaSolicitacao = ++solicitacaoFiltro;

  if (tipoAtual === tipo) {
    tipoAtual = null;
    digimonsDoTipo = [];

    tipoRealAtual = null;
    digimonsDoTipoReal = [];

    nivelAtual = null;
    digimonsDoNivel = [];

    filtroNivel.value = "";
    filtroTipoReal.value = "";

    atualizarBotoesTipos();
    aplicarPesquisa();

    return;
  }

  tipoAtual = tipo;
  digimonsDoTipo = [];

  paginaAtual = 1;
  atualizarBotoesTipos();

  grid.innerHTML = `
    <div class="carregando">
      Buscando Digimons da classificação ${tipo}...
      <br><br>
      Aguarde um momento.
    </div>
  `;

  const resultados = [];

  let indice = 0;
  let carregados = 0;

  const total = todosDigimons.length;

  async function trabalhador() {
    while (indice < total) {
      const posicao = indice++;
      const digimon = todosDigimons[posicao];

      try {
        const atributos = await obterAtributos(digimon);

        if (atributos.includes(normalizarTipo(tipo))) {
          resultados.push(digimon);
        }

      } catch (erro) {
        console.warn("Erro ao consultar:", digimon.name, erro);
      }

      carregados++;

      if (carregados % 40 === 0 || carregados === total) {
        if (novaSolicitacao === solicitacaoFiltro) {
          grid.innerHTML = `
            <div class="carregando">
              Procurando Digimons ${tipo}...
              <br><br>
              ${carregados} de ${total} consultados
            </div>
          `;
        }
      }
    }
  }

  try {
    await Promise.all(
      Array.from({ length: 5 }, () => trabalhador())
    );

    if (novaSolicitacao !== solicitacaoFiltro) {
      return;
    }

    digimonsDoTipo = resultados;

    aplicarPesquisa();

    console.log(
      `Digimons da classificação ${tipo}:`,
      resultados.length
    );

  } catch (erro) {
    console.error(erro);

    if (novaSolicitacao === solicitacaoFiltro) {
      grid.innerHTML = `
        <div class="erro">
          <h3>Não foi possível filtrar os Digimons.</h3>
          <p>Tente novamente.</p>
        </div>
      `;
    }
  }
}


// FILTRAR PELO TIPO REAL DA DIGI-API

async function filtrarPorTipoReal(tipo) {
  const novaSolicitacao = ++solicitacaoFiltro;

  tipoRealAtual = tipo || null;
  digimonsDoTipoReal = [];

  paginaAtual = 1;

  if (!tipoRealAtual) {
    aplicarPesquisa();
    return;
  }

  grid.innerHTML = `
    <div class="carregando">
      Buscando Digimons do tipo ${tipoRealAtual}...
      <br><br>
      Aguarde um momento.
    </div>
  `;

  const resultados = [];

  let indice = 0;
  let carregados = 0;

  const total = todosDigimons.length;

  async function trabalhador() {
    while (indice < total) {
      const posicao = indice++;
      const digimon = todosDigimons[posicao];

      try {
        const tipos = await obterTiposReais(digimon);

        if (tipos.includes(normalizarTipo(tipoRealAtual))) {
          resultados.push(digimon);
        }

      } catch (erro) {
        console.warn("Erro ao consultar tipo:", digimon.name, erro);
      }

      carregados++;

      if (
        (carregados % 40 === 0 || carregados === total) &&
        novaSolicitacao === solicitacaoFiltro
      ) {
        grid.innerHTML = `
          <div class="carregando">
            Procurando Digimons do tipo ${tipoRealAtual}...
            <br><br>
            ${carregados} de ${total} consultados
          </div>
        `;
      }
    }
  }

  await Promise.all(
    Array.from({ length: 5 }, () => trabalhador())
  );

  if (novaSolicitacao !== solicitacaoFiltro) return;

  digimonsDoTipoReal = resultados;

  aplicarPesquisa();

  console.log(
    `Digimons do tipo ${tipoRealAtual}:`,
    resultados.length
  );
}


// CARREGAR OS TIPOS DE TODOS OS DIGIMONS PARA A ORDENAÇÃO

async function carregarTiposParaOrdenacao() {
  let indice = 0;
  const total = todosDigimons.length;

  async function trabalhador() {
    while (indice < total) {
      const digimon = todosDigimons[indice++];

      try {
        await obterTiposReais(digimon);
      } catch (erro) {
        console.warn(
          "Não foi possível obter o tipo de",
          digimon.name,
          erro
        );
      }
    }
  }

  await Promise.all(
    Array.from({ length: 5 }, () => trabalhador())
  );
}


// FILTRAR POR NÍVEL

async function filtrarPorNivel(nivel) {
  const novaSolicitacao = ++solicitacaoFiltro;

  nivelAtual = nivel || null;
  digimonsDoNivel = [];

  paginaAtual = 1;

  if (!nivelAtual) {
    aplicarPesquisa();
    return;
  }

  grid.innerHTML = `
    <div class="carregando">
      Buscando Digimons do nível ${nivelAtual}...
    </div>
  `;

  const resultados = [];

  let indice = 0;
  const total = todosDigimons.length;

  async function trabalhador() {
    while (indice < total) {
      const posicao = indice++;
      const digimon = todosDigimons[posicao];

      try {
        const niveis = await obterNiveis(digimon);

        if (niveis.includes(normalizarTipo(nivelAtual))) {
          resultados.push(digimon);
        }

      } catch (erro) {
        console.warn(
          "Erro ao consultar nível:",
          digimon.name,
          erro
        );
      }
    }
  }

  try {
    await Promise.all(
      Array.from({ length: 5 }, () => trabalhador())
    );

    if (novaSolicitacao !== solicitacaoFiltro) {
      return;
    }

    digimonsDoNivel = resultados;

    aplicarPesquisa();

  } catch (erro) {
    console.error(erro);

    grid.innerHTML = `
      <div class="erro">
        <h3>Não foi possível filtrar os Digimons.</h3>
        <p>Tente novamente.</p>
      </div>
    `;
  }
}


// ATUALIZAR BOTÕES DE CLASSIFICAÇÃO

function atualizarBotoesTipos() {
  const botoes = document.querySelectorAll(".tipo-btn");

  botoes.forEach(function (botao) {
    const tipo = botao.getAttribute("data-tipo");
    const selecionado = tipo === tipoAtual;

    botao.classList.toggle("tipo-selecionado", selecionado);
    botao.setAttribute("aria-pressed", selecionado);
  });
}


// PESQUISA E FILTROS

function aplicarPesquisa() {
  let base = todosDigimons;

  if (tipoAtual) {
    base = base.filter(function (digimon) {
      return digimonsDoTipo.some(
        item => item.id === digimon.id
      );
    });
  }

  if (nivelAtual) {
    base = base.filter(function (digimon) {
      return digimonsDoNivel.some(
        item => item.id === digimon.id
      );
    });
  }

  if (tipoRealAtual) {
    base = base.filter(function (digimon) {
      return digimonsDoTipoReal.some(
        item => item.id === digimon.id
      );
    });
  }

  const encontrados = base.filter(function (digimon) {
    return digimon.name
      .toLowerCase()
      .includes(textoPesquisa);
  });

  digimonsFiltrados = ordenarDigimons(encontrados);

  paginaAtual = 1;

  mostrarPagina();
}



// EVENTO DE ORDENAÇÃO

ordenacaoDigimons.addEventListener("change", async function () {
  ordenacaoAtual = ordenacaoDigimons.value;

  const novaSolicitacao = ++solicitacaoFiltro;

  if (
    ordenacaoAtual === "tipo" ||
    ordenacaoAtual === "releaseAsc" ||
    ordenacaoAtual === "releaseDesc"
  ) {
    let mensagem = "Organizando Digimons...";

    if (ordenacaoAtual === "tipo") {
      mensagem = "Organizando Digimons por tipo...";
    }

    if (ordenacaoAtual === "releaseAsc") {
      mensagem = "Organizando do lançamento mais antigo ao mais recente...";
    }

    if (ordenacaoAtual === "releaseDesc") {
      mensagem = "Organizando do lançamento mais recente ao mais antigo...";
    }

    grid.innerHTML = `
      <div class="carregando">
        ${mensagem}
        <br><br>
        Aguarde um momento.
      </div>
    `;

    if (ordenacaoAtual === "tipo") {
      await carregarTiposParaOrdenacao();
    }

    if (novaSolicitacao !== solicitacaoFiltro) return;
  }

  aplicarPesquisa();
});

// EVENTO DO FILTRO POR NÍVEL

filtroNivel.addEventListener("change", function () {
  filtrarPorNivel(filtroNivel.value);
});


// EVENTO DO FILTRO POR TIPO REAL

filtroTipoReal.addEventListener("change", function () {
  filtrarPorTipoReal(filtroTipoReal.value);
});


// PESQUISAR POR NOME

pesquisa.addEventListener("input", function () {
  textoPesquisa = pesquisa.value.toLowerCase().trim();
  aplicarPesquisa();
});


// PESQUISAR POR ID

const pesquisaId = document.getElementById("pesquisaId");
const btnPesquisarId = document.getElementById("btnPesquisarId");

async function pesquisarPorId() {
  const id = pesquisaId.value.trim();

  if (!id || Number(id) < 1 || !Number.isInteger(Number(id))) {
    alert("Digite um ID válido!");
    return;
  }

  grid.innerHTML = `
    <div class="carregando">
      Procurando Digimon...
    </div>
  `;

  try {
    const resposta = await fetch(`${API_URL}/${id}`);

    if (!resposta.ok) {
      throw new Error("Digimon não encontrado.");
    }

    const dados = await resposta.json();

    const imagem = Array.isArray(dados.images)
      ? dados.images[0]?.href
      : dados.images?.href;

    const digimonEncontrado = {
      id: dados.id,
      name: dados.name,
      image: imagem || dados.image?.href || dados.image || "",
    };

    pesquisa.value = "";
    textoPesquisa = "";

    tipoAtual = null;
    digimonsDoTipo = [];

    atualizarBotoesTipos();

    mostrarDigimons(grid, [digimonEncontrado]);

    const paginacao = document.getElementById("paginacao");

    if (paginacao) {
      paginacao.innerHTML = "";
    }

    rolarParaLista();

  } catch (erro) {
    console.error(erro);

    grid.innerHTML = `
      <div class="erro">
        <h3>Digimon não encontrado!</h3>
        <p>Verifique o ID e tente novamente.</p>
      </div>
    `;

    const paginacao = document.getElementById("paginacao");

    if (paginacao) {
      paginacao.innerHTML = "";
    }
  }
}

btnPesquisarId.addEventListener("click", pesquisarPorId);

pesquisaId.addEventListener("keydown", function (event) {
  if (event.key === "Enter") {
    pesquisarPorId();
  }
});


// VOLTAR À LISTA COMPLETA

function voltarListaCompleta() {
  solicitacaoFiltro++;

  pesquisa.value = "";
  pesquisaId.value = "";

  textoPesquisa = "";

  tipoAtual = null;
  digimonsDoTipo = [];

  tipoRealAtual = null;
  digimonsDoTipoReal = [];

  nivelAtual = null;
  digimonsDoNivel = [];

  filtroNivel.value = "";
  filtroTipoReal.value = "";

  atualizarBotoesTipos();

  paginaAtual = 1;

  digimonsFiltrados = ordenarDigimons(todosDigimons);

  mostrarPagina();
}


// EVENTOS DOS CAMPOS DE PESQUISA

pesquisa.addEventListener("input", function () {
  if (pesquisa.value.trim() === "") {
    voltarListaCompleta();
  }
});

pesquisaId.addEventListener("input", function () {
  if (pesquisaId.value.trim() === "") {
    voltarListaCompleta();
  }
});


// EVENTOS DOS BOTÕES DE CLASSIFICAÇÃO

document.querySelectorAll(".tipo-btn").forEach(function (botao) {
  botao.addEventListener("click", function () {
    const tipo = botao.getAttribute("data-tipo");
    filtrarPorTipo(tipo);
  });
});


// CARREGAR NÍVEIS NO SELETOR


function traduzirNivel(nivel) {
  const traducoes = {
    "fresh": "Bebê I",
    "baby": "Bebê I",
    "baby i": "Bebê I",
    "in training": "Bebê II",
    "baby ii": "Bebê II",
    "training": "Bebê II",
    "rookie": "Novato",
    "child": "Novato",
    "champion": "Campeão",
    "adult": "Campeão",
    "ultimate": "Perfeito",
    "perfect": "Perfeito",
    "mega": "Mega",
    "ultimate level": "Mega",
    "armor": "Armadura",
    "hybrid": "Híbrido",
    "unknown": "Desconhecido"
  };

  const chave = String(nivel || "").trim().toLowerCase();

  return traducoes[chave] || nivel;
}



async function carregarOpcoesNiveis() {
  try {
    let pagina = 0;
    let continuar = true;

    const niveis = [];

    while (continuar) {
      const resposta = await fetch(
        `https://digi-api.com/api/v1/level?page=${pagina}`
      );

      if (!resposta.ok) {
        throw new Error("Erro ao carregar os níveis.");
      }

      const dados = await resposta.json();
      const campos = dados.content?.fields || [];

      campos.forEach(function (nivel) {
        if (nivel.name) {
          niveis.push(nivel.name);
        }
      });

      continuar = Boolean(dados.pageable?.nextPage);
      pagina++;
    }

    filtroNivel.innerHTML =
      '<option value="">Todos os níveis</option>';

    [...new Set(niveis)]
      .sort((a, b) =>
        traduzirNivel(a).localeCompare(traduzirNivel(b), "pt-BR")
      )
      .forEach(function (nivel) {
        const opcao = document.createElement("option");

      
        opcao.value = nivel;

      
        opcao.textContent = traduzirNivel(nivel);

        filtroNivel.appendChild(opcao);
      });

  } catch (erro) {
    console.error("Erro ao carregar níveis:", erro);
  }
}


// CARREGAR OPÇÕES DE TIPOS REAIS DA API

async function carregarOpcoesTiposReais() {
  try {
    let pagina = 0;
    let continuar = true;

    const tipos = [];

    while (continuar) {
      const resposta = await fetch(
        `https://digi-api.com/api/v1/type?page=${pagina}`
      );

      if (!resposta.ok) {
        throw new Error("Erro ao carregar os tipos.");
      }

      const dados = await resposta.json();
      const campos = dados.content?.fields || [];

      campos.forEach(function (tipo) {
        if (tipo.name) {
          tipos.push(tipo.name);
        }
      });

      continuar = Boolean(dados.pageable?.nextPage);
      pagina++;
    }

    filtroTipoReal.innerHTML =
      '<option value="">Todos os tipos</option>';

    [...new Set(tipos)]
      .sort((a, b) => a.localeCompare(b, "pt-BR"))
      .forEach(function (tipo) {
        const opcao = document.createElement("option");

        opcao.value = tipo;
        opcao.textContent = tipo;

        filtroTipoReal.appendChild(opcao);
      });

  } catch (erro) {
    console.error("Erro ao carregar tipos:", erro);

    filtroTipoReal.innerHTML =
      '<option value="">Tipos indisponíveis</option>';
  }
}


// INICIAR SITE

carregarOpcoesNiveis();
carregarOpcoesTiposReais();
carregarDigimons();