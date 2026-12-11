
// =============================================
// DIGISTORY - CADASTRO, LOGIN E FAVORITOS
// =============================================

const CHAVE_USUARIOS = "digistory_usuarios";
const CHAVE_SESSAO = "digistory_sessao";

const modalConta = document.getElementById("modalConta");
const btnConta = document.getElementById("btnConta");
const fecharModal = document.getElementById("fecharModal");

const formLogin = document.getElementById("formLogin");
const formCadastro = document.getElementById("formCadastro");

const formularioLogin = document.getElementById("formularioLogin");
const formularioCadastro = document.getElementById("formularioCadastro");

const areaFormularios = document.getElementById("areaFormularios");
const areaUsuario = document.getElementById("areaUsuario");

const mensagemConta = document.getElementById("mensagemConta");
const mensagemUsuario = document.getElementById("mensagemUsuario");

const mostrarCadastro = document.getElementById("mostrarCadastro");
const mostrarLogin = document.getElementById("mostrarLogin");
const btnSair = document.getElementById("btnSair");

const gridFavoritos = document.getElementById("gridFavoritos");
const contadorFavoritos = document.getElementById("contadorFavoritos");

let usuarioAtual = localStorage.getItem(CHAVE_SESSAO);


// =============================================
// FUNÇÕES DE ARMAZENAMENTO
// =============================================

function obterUsuarios() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_USUARIOS)) || [];
  } catch {
    return [];
  }
}

function salvarUsuarios(usuarios) {
  localStorage.setItem(CHAVE_USUARIOS, JSON.stringify(usuarios));
}

function obterChaveFavoritos() {
  return `digistory_favoritos_${usuarioAtual}`;
}

function obterFavoritos() {
  if (!usuarioAtual) return [];

  try {
    return JSON.parse(localStorage.getItem(obterChaveFavoritos())) || [];
  } catch {
    return [];
  }
}

function salvarFavoritos(favoritos) {
  if (!usuarioAtual) return;

  localStorage.setItem(
    obterChaveFavoritos(),
    JSON.stringify(favoritos)
  );

  atualizarContadorFavoritos();
}


// =============================================
// JANELA DE CONTA
// =============================================

function abrirModalConta() {
  modalConta.classList.add("modal-aberto");
  modalConta.setAttribute("aria-hidden", "false");
  mensagemConta.textContent = "";

  atualizarAreaConta();
}

function fecharJanelaConta() {
  modalConta.classList.remove("modal-aberto");
  modalConta.setAttribute("aria-hidden", "true");
  mensagemConta.textContent = "";
}

btnConta.addEventListener("click", abrirModalConta);
fecharModal.addEventListener("click", fecharJanelaConta);

modalConta.addEventListener("click", function (event) {
  if (event.target === modalConta) {
    fecharJanelaConta();
  }
});

document.addEventListener("keydown", function (event) {
  if (event.key === "Escape") {
    fecharJanelaConta();
  }
});

mostrarCadastro.addEventListener("click", function () {
  formLogin.hidden = true;
  formCadastro.hidden = false;
  mensagemConta.textContent = "";
});

mostrarLogin.addEventListener("click", function () {
  formCadastro.hidden = true;
  formLogin.hidden = false;
  mensagemConta.textContent = "";
});


// =============================================
// ATUALIZAR A ÁREA DA CONTA
// =============================================

function atualizarAreaConta() {
  if (usuarioAtual) {
    const usuario = obterUsuarios().find(
      item => item.usuario === usuarioAtual
    );

    if (usuario) {
      areaFormularios.hidden = true;
      areaUsuario.hidden = false;

      mensagemUsuario.textContent = `Olá, ${usuario.nome}!`;
      btnConta.textContent = `Olá, ${usuario.nome}`;

      return;
    }

    // Sessão inválida
    usuarioAtual = null;
    localStorage.removeItem(CHAVE_SESSAO);
  }

  areaFormularios.hidden = false;
  areaUsuario.hidden = true;
  formLogin.hidden = false;
  formCadastro.hidden = true;

  btnConta.textContent = "Entrar / Cadastrar";
}


// =============================================
// CADASTRO
// =============================================

formularioCadastro.addEventListener("submit", function (event) {
  event.preventDefault();

  const nome = document.getElementById("cadastroNome").value.trim();
  const usuario = document
    .getElementById("cadastroUsuario")
    .value.trim()
    .toLowerCase();

  const senha = document.getElementById("cadastroSenha").value;

  if (nome.length < 2) {
    mensagemConta.textContent = "Digite um nome válido.";
    return;
  }

  if (!/^[a-zA-Z0-9_]{3,20}$/.test(usuario)) {
    mensagemConta.textContent =
      "O usuário deve ter de 3 a 20 caracteres, usando letras, números ou _.";
    return;
  }

  if (senha.length < 4) {
    mensagemConta.textContent =
      "A senha precisa ter pelo menos 4 caracteres.";
    return;
  }

  const usuarios = obterUsuarios();

  const usuarioExiste = usuarios.some(
    item => item.usuario === usuario
  );

  if (usuarioExiste) {
    mensagemConta.textContent =
      "Esse nome de usuário já está cadastrado.";
    return;
  }

  usuarios.push({
    nome: nome,
    usuario: usuario,
    senha: senha
  });

  salvarUsuarios(usuarios);

  usuarioAtual = usuario;
  localStorage.setItem(CHAVE_SESSAO, usuarioAtual);

  formularioCadastro.reset();

  atualizarAreaConta();
  atualizarContadorFavoritos();
  renderizarFavoritos();

  mensagemConta.textContent = "Conta criada com sucesso!";
});


// =============================================
// LOGIN
// =============================================

formularioLogin.addEventListener("submit", function (event) {
  event.preventDefault();

  const usuario = document
    .getElementById("loginUsuario")
    .value.trim()
    .toLowerCase();

  const senha = document.getElementById("loginSenha").value;

  const usuarios = obterUsuarios();

  const conta = usuarios.find(function (item) {
    return item.usuario === usuario && item.senha === senha;
  });

  if (!conta) {
    mensagemConta.textContent =
      "Usuário ou senha incorretos.";
    return;
  }

  usuarioAtual = conta.usuario;
  localStorage.setItem(CHAVE_SESSAO, usuarioAtual);

  formularioLogin.reset();

  atualizarAreaConta();
  atualizarContadorFavoritos();
  renderizarFavoritos();

  mensagemConta.textContent = "Login realizado com sucesso!";
});


// =============================================
// SAIR DA CONTA
// =============================================

btnSair.addEventListener("click", function () {
  usuarioAtual = null;

  localStorage.removeItem(CHAVE_SESSAO);

  atualizarAreaConta();
  atualizarContadorFavoritos();
  renderizarFavoritos();

  mensagemConta.textContent = "Você saiu da sua conta.";
});


// =============================================
// CRIAR BOTÃO DE FAVORITO NOS CARDS
// =============================================

function adicionarBotoesFavoritos() {
  const cards = document.querySelectorAll(
    "#digimonGrid .digimon-card, #digimonPopulares .digimon-card"
  );

  cards.forEach(function (card) {
    if (card.querySelector(".botao-favorito")) return;

    const nome = card.querySelector(".digimon-info h3")?.textContent?.trim();
    const imagem = card.querySelector("img")?.src;
    const numeroTexto = card.querySelector(".numero")?.textContent || "";
    const id = Number(numeroTexto.replace("#", ""));

    if (!nome) return;

    const botao = document.createElement("button");

    botao.type = "button";
    botao.className = "botao-favorito";
    botao.setAttribute("aria-label", `Adicionar ${nome} aos favoritos`);
    botao.setAttribute("data-nome", nome);

    const favorito = obterFavoritos().some(
      item => item.nome.toLowerCase() === nome.toLowerCase()
    );

    botao.textContent = favorito ? "♥" : "♡";
    botao.classList.toggle("favorito-ativo", favorito);

    card.appendChild(botao);

    botao.addEventListener("click", function (event) {
      event.preventDefault();
      event.stopPropagation();

      alternarFavorito({
        id: id,
        nome: nome,
        imagem: imagem
      });
    });
  });
}


// =============================================
// ADICIONAR OU REMOVER FAVORITO
// =============================================

function alternarFavorito(digimon) {
  if (!usuarioAtual) {
    abrirModalConta();
    mensagemConta.textContent =
      "Entre ou cadastre-se para salvar seus favoritos.";
    return;
  }

  const favoritos = obterFavoritos();

  const indice = favoritos.findIndex(
    item => item.nome.toLowerCase() === digimon.nome.toLowerCase()
  );

  if (indice >= 0) {
    favoritos.splice(indice, 1);
  } else {
    favoritos.push(digimon);
  }

  salvarFavoritos(favoritos);
  adicionarBotoesFavoritos();
  renderizarFavoritos();
}


// =============================================
// ATUALIZAR CONTADOR
// =============================================

function atualizarContadorFavoritos() {
  const quantidade = obterFavoritos().length;

  contadorFavoritos.textContent = quantidade;
}


// =============================================
// MOSTRAR FAVORITOS
// =============================================

function renderizarFavoritos() {
  if (!gridFavoritos) return;

  gridFavoritos.innerHTML = "";

  if (!usuarioAtual) {
    gridFavoritos.innerHTML = `
      <div class="favoritos-vazio">
        Entre na sua conta para visualizar seus favoritos.
        <br><br>
        <button type="button" class="botao-abrir-conta">
          Entrar / Cadastrar
        </button>
      </div>
    `;

    gridFavoritos
      .querySelector(".botao-abrir-conta")
      .addEventListener("click", abrirModalConta);

    return;
  }

  const favoritos = obterFavoritos();

  if (favoritos.length === 0) {
    gridFavoritos.innerHTML = `
      <div class="favoritos-vazio">
        Você ainda não adicionou nenhum Digimon aos favoritos.
        <br>
        Explore a lista e clique no coração dos seus personagens preferidos!
      </div>
    `;

    return;
  }

  favoritos.forEach(function (digimon) {
    const card = document.createElement("article");
    card.className = "digimon-card";

    const numero = String(digimon.id || "?").padStart(3, "0");

    const numeroElemento = document.createElement("span");
    numeroElemento.className = "numero";
    numeroElemento.textContent = `#${numero}`;

    const imagem = document.createElement("img");
    imagem.src = digimon.imagem || "";
    imagem.alt = digimon.nome;
    imagem.loading = "lazy";

    const informacoes = document.createElement("div");
    informacoes.className = "digimon-info";

    const titulo = document.createElement("h3");
    titulo.textContent = digimon.nome;

    const botaoInfo = document.createElement("button");
    botaoInfo.className = "info-btn";
    botaoInfo.textContent = "Ver informações";

    botaoInfo.addEventListener("click", function () {
      window.location.href =
        "personagem.html?nome=" + encodeURIComponent(digimon.nome);
    });

    informacoes.appendChild(titulo);
    informacoes.appendChild(botaoInfo);

    const botaoFavorito = document.createElement("button");
    botaoFavorito.type = "button";
    botaoFavorito.className = "botao-favorito favorito-ativo";
    botaoFavorito.textContent = "♥";
    botaoFavorito.setAttribute(
      "aria-label",
      `Remover ${digimon.nome} dos favoritos`
    );

    botaoFavorito.addEventListener("click", function () {
      alternarFavorito(digimon);
    });

    card.appendChild(numeroElemento);
    card.appendChild(imagem);
    card.appendChild(informacoes);
    card.appendChild(botaoFavorito);

    gridFavoritos.appendChild(card);
  });
}


// =============================================
// OBSERVAR OS CARDS CRIADOS PELO SCRIPT PRINCIPAL
// =============================================

const observadorCards = new MutationObserver(function () {
  adicionarBotoesFavoritos();
});

const gridPrincipal = document.getElementById("digimonGrid");
const gridDestaques = document.getElementById("digimonPopulares");

if (gridPrincipal) {
  observadorCards.observe(gridPrincipal, {
    childList: true,
    subtree: true
  });
}

if (gridDestaques) {
  observadorCards.observe(gridDestaques, {
    childList: true,
    subtree: true
  });
}


// =============================================
// INICIALIZAÇÃO
// =============================================

atualizarAreaConta();
atualizarContadorFavoritos();
renderizarFavoritos();
adicionarBotoesFavoritos();
