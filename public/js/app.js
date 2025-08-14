// ===== Persistência =====
const STORAGE_KEY = "pacientes_local";

// Carrega lista do LocalStorage
function loadAll() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

// Salva lista no LocalStorage
function saveAll(arr) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
}

// Gera ID simples
function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// ===== Helpers de data e formatação =====
function toISOFromInput(val) {
  if (!val) return null;
  return new Date(val + "T00:00:00").toISOString();
}
function fromISOToInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function formatDateBR(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d)) return "";
  return d.toLocaleDateString("pt-BR");
}
function calcIdade(isoNascimento) {
  if (!isoNascimento) return null;
  const d = new Date(isoNascimento);
  if (isNaN(d)) return null;
  const hoje = new Date();
  let idade = hoje.getFullYear() - d.getFullYear();
  const m = hoje.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && hoje.getDate() < d.getDate())) idade--;
  return idade;
}

// ===== Máscaras (usa masks.js) =====
const Masks = window.Masks || {
  cpf: (v) => v,
  telefone: (v) => v,
  email: (v) => v,
};

// Aplica máscara ao digitar
["cpf", "telefone", "email"].forEach((id) => {
  document.addEventListener("input", (e) => {
    if (e.target && e.target.id === id) {
      const f = Masks[id];
      if (typeof f === "function") e.target.value = f(e.target.value || "");
    }
  });
});

// ===== DOM =====
const tbody = document.querySelector("#tabela tbody");
const form = document.getElementById("formPaciente");
const btnCancelar = document.getElementById("btnCancelar");
const btnLimparTudo = document.getElementById("btnLimparTudo");
const busca = document.getElementById("busca");
const idField = document.getElementById("pacienteId");

const fields = {
  nome: document.getElementById("nome"),
  cpf: document.getElementById("cpf"),
  email: document.getElementById("email"),
  telefone: document.getElementById("telefone"),
  dataNascimento: document.getElementById("dataNascimento"),
  endereco: document.getElementById("endereco"),
  alergias: document.getElementById("alergias"),
  observacoes: document.getElementById("observacoes"),
  ultimaConsulta: document.getElementById("ultimaConsulta"),
  proximaConsulta: document.getElementById("proximaConsulta"),
};

function limparForm() {
  idField.value = "";
  Object.values(fields).forEach((el) => (el.value = ""));
}

function filtrar(lista, texto) {
  if (!texto) return lista;
  const t = texto.toLowerCase();
  return lista.filter(p =>
    (p.nome || "").toLowerCase().includes(t) ||
    (p.email || "").toLowerCase().includes(t) ||
    Masks.cpf(p.cpf || "").toLowerCase().includes(t)
  );
}

function ordenarPorProximaConsulta(lista) {
  const toTime = (s) => (s ? new Date(s).getTime() : Infinity);
  return [...lista].sort((a, b) => toTime(a.proximaConsulta) - toTime(b.proximaConsulta));
}

function render() {
  const all = loadAll();
  const filtrados = ordenarPorProximaConsulta(filtrar(all, busca.value));
  tbody.innerHTML = "";

  for (const p of filtrados) {
    const idade = p.idade ?? calcIdade(p.dataNascimento);
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${p.nome || ""}</td>
      <td>${Masks.cpf(p.cpf || "")}</td>
      <td>${p.email || ""}</td>
      <td>${Masks.telefone(p.telefone || "")}</td>
      <td>${idade ?? ""}</td>
      <td>${formatDateBR(p.ultimaConsulta)}</td>
      <td>${formatDateBR(p.proximaConsulta)}</td>
      <td>${p.endereco || ""}</td>
      <td>
        <button class="link" data-editar="${p._id}">Editar</button>
        <button class="link danger" data-excluir="${p._id}">Excluir</button>
      </td>
    `;
    tbody.appendChild(tr);
  }
}

// Criar/Atualizar
form.addEventListener("submit", (e) => {
  e.preventDefault();

  const id = idField.value || null;
  const payload = {
    _id: id || uid(),
    nome: fields.nome.value.trim(),
    cpf: fields.cpf.value.trim(),
    email: fields.email.value.trim(),
    telefone: fields.telefone.value.trim(),
    dataNascimento: fields.dataNascimento.value ? toISOFromInput(fields.dataNascimento.value) : null,
    endereco: fields.endereco.value.trim(),
    alergias: fields.alergias.value.trim(),
    observacoes: fields.observacoes.value.trim(),
    ultimaConsulta: fields.ultimaConsulta.value ? toISOFromInput(fields.ultimaConsulta.value) : null,
    proximaConsulta: fields.proximaConsulta.value ? toISOFromInput(fields.proximaConsulta.value) : null,
    createdAt: id ? undefined : new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  // calcula idade no front (opcional)
  payload.idade = calcIdade(payload.dataNascimento);

  const all = loadAll();
  if (id) {
    const idx = all.findIndex(p => p._id === id);
    if (idx >= 0) all[idx] = { ...all[idx], ...payload };
  } else {
    all.push(payload);
  }
  saveAll(all);
  limparForm();
  render();
});

btnCancelar.addEventListener("click", limparForm);

// Editar / Excluir
tbody.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;

  const all = loadAll();

  if (btn.dataset.editar) {
    const p = all.find(x => x._id === btn.dataset.editar);
    if (!p) return;
    idField.value = p._id;
    fields.nome.value = p.nome || "";
    fields.cpf.value = p.cpf || "";
    fields.email.value = p.email || "";
    fields.telefone.value = p.telefone || "";
    fields.dataNascimento.value = fromISOToInput(p.dataNascimento);
    fields.endereco.value = p.endereco || "";
    fields.alergias.value = p.alergias || "";
    fields.observacoes.value = p.observacoes || "";
    fields.ultimaConsulta.value = fromISOToInput(p.ultimaConsulta);
    fields.proximaConsulta.value = fromISOToInput(p.proximaConsulta);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (btn.dataset.excluir) {
    if (!confirm("Confirma a exclusão deste paciente?")) return;
    const idx = all.findIndex(x => x._id === btn.dataset.excluir);
    if (idx >= 0) {
      all.splice(idx, 1);
      saveAll(all);
      render();
    }
  }
});

// Busca
busca.addEventListener("input", render);

// Limpar tudo
btnLimparTudo.addEventListener("click", () => {
  if (confirm("Isso removerá TODOS os registros salvos no navegador. Continuar?")) {
    localStorage.removeItem(STORAGE_KEY);
    render();
  }
});

// Inicializa
document.addEventListener("DOMContentLoaded", render);
