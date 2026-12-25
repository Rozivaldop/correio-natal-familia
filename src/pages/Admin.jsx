import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Plus,
  Trash2,
  Check,
  QrCode,
  SkipForward,
  Sparkles,
  LogOut,
  Mail,
  Pencil,
  Trophy,
  Music,
  RotateCcw,
  Upload,
  Download,
  Flame,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Tv,
  Bell,
  Send,
  PenLine,
  BookOpen,
  ImagePlus,
  X,
} from 'lucide-react'
import { supabase, useAoVivo, buscarParticipantes, nomeDe } from '../supabaseClient'
import { enviarFotoParaSupabase } from '../uploadFoto'
import Carta, { MODELOS } from '../Carta'
import Resenha, { CATEGORIAS_RESENHA } from '../Resenha'

// Troque esta senha pela sua senha secreta de auditoria
const SENHA_AUDITORIA = 'natal2026'

const buscarCartas = () =>
  supabase.from('cartas').select('*, participantes(nome, apelido)').order('criado_em')
const buscarEstadoTv = () => supabase.from('tv_estado').select('*').eq('id', 1)

const normalizar = (t) =>
  (t || '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase()

const escaparHtml = (str) =>
  String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

// Estilos das molduras para o PDF (iguais às cartinhas enviadas)
const ESTILOS_PDF = `
  @page {
    size: A4;
    margin: 14mm;
  }
  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  body {
    font-family: Georgia, 'Times New Roman', serif;
    background: #ffffff;
    color: #1f1b16;
    margin: 0;
    padding: 0;
  }
  .capa {
    text-align: center;
    padding: 24px 20px 20px;
    margin-bottom: 24px;
    border-radius: 20px;
    background: linear-gradient(135deg, #6f1215 0%, #8c1d18 55%, #14452f 100%);
    color: #fffdf7;
    border: 3px solid #d4a33b;
  }
  .capa .icone { font-size: 38px; margin: 0 0 6px; }
  .capa h1 {
    margin: 0;
    font-size: 30px;
    color: #f8e3a1;
    letter-spacing: 0.5px;
  }
  .capa .sub {
    margin: 8px 0 0;
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 14px;
    color: #fdf5e6;
    opacity: 0.95;
  }
  .secao-titulo {
    font-family: system-ui, -apple-system, sans-serif;
    color: #14452f;
    font-size: 17px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 1px;
    border-left: 5px solid #d4a33b;
    padding: 4px 0 4px 12px;
    margin: 26px 0 14px;
    break-after: avoid;
    page-break-after: avoid;
  }
  .secao-titulo.resenha {
    color: #581c87;
    border-left-color: #eab308;
  }
  .carta-frame {
    position: relative;
    border-radius: 18px;
    padding: 10px;
    margin-bottom: 20px;
    break-inside: avoid;
    page-break-inside: avoid;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.08);
  }
  .carta-interna {
    border-radius: 12px;
    padding: 22px 26px 18px;
    text-align: center;
    border: 2px dashed rgba(212, 163, 59, 0.75);
  }
  /* Modelo Clássico (Vermelho Natalino) */
  .modelo-classico {
    background: linear-gradient(145deg, #fffdf7 0%, #fff4f2 100%);
    border: 4px solid #991b1b;
  }
  .modelo-classico .carta-interna { border-color: #c59632; }
  .modelo-classico .selo { background: #991b1b; color: #fef08a; }

  /* Modelo Dourado / Estrela */
  .modelo-dourado, .modelo-estrela {
    background: linear-gradient(145deg, #fffdf2 0%, #fef3c7 100%);
    border: 4px solid #b45309;
  }
  .modelo-dourado .carta-interna, .modelo-estrela .carta-interna { border-color: #d97706; }
  .modelo-dourado .selo, .modelo-estrela .selo { background: #b45309; color: #fffbeb; }

  /* Modelo Verde / Pinheiro */
  .modelo-verde, .modelo-pinheiro {
    background: linear-gradient(145deg, #f7fdf9 0%, #e6f4ea 100%);
    border: 4px solid #166534;
  }
  .modelo-verde .carta-interna, .modelo-pinheiro .carta-interna { border-color: #c59632; }
  .modelo-verde .selo, .modelo-pinheiro .selo { background: #166534; color: #fef08a; }

  /* Modelo Neve / Azul */
  .modelo-neve, .modelo-azul {
    background: linear-gradient(145deg, #f8fbff 0%, #e0f2fe 100%);
    border: 4px solid #1e40af;
  }
  .modelo-neve .carta-interna, .modelo-azul .carta-interna { border-color: #60a5fa; }
  .modelo-neve .selo, .modelo-azul .selo { background: #1e40af; color: #ffffff; }

  /* Modelo Resenha (Roxo & Ouro) */
  .modelo-resenha {
    background: linear-gradient(145deg, #2e1065 0%, #4c1d95 100%);
    border: 4px solid #facc15;
    color: #ffffff;
  }
  .modelo-resenha .carta-interna { border-color: rgba(250, 204, 21, 0.7); }
  .modelo-resenha .selo { background: #facc15; color: #1e1b4b; }
  .modelo-resenha .para { color: #fde68a; }
  .modelo-resenha .msg { color: #ffffff; }
  .modelo-resenha .de { color: #e9d5ff; border-top-color: rgba(250, 204, 21, 0.35); }

  .topo-carta {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 12px;
    font-family: system-ui, -apple-system, sans-serif;
  }
  .selo {
    display: inline-block;
    padding: 4px 12px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.5px;
    text-transform: uppercase;
  }
  .para {
    font-size: 14px;
    font-weight: 700;
    color: #7c2d12;
  }
  .foto-carta-wrap {
    margin: 12px auto 14px;
    text-align: center;
  }
  .foto-carta {
    max-width: 100%;
    max-height: 260px;
    border-radius: 12px;
    border: 4px solid #ffffff;
    box-shadow: 0 3px 12px rgba(0, 0, 0, 0.22);
    object-fit: contain;
  }
  .msg {
    font-size: 18px;
    line-height: 1.65;
    color: #1f1b16;
    margin: 14px 0 18px;
    white-space: pre-wrap;
    word-wrap: break-word;
  }
  .de {
    border-top: 1px solid rgba(140, 29, 24, 0.2);
    padding-top: 10px;
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 13px;
    color: #5c5347;
  }
  .de b { color: inherit; font-weight: 800; }
  .rodape {
    text-align: center;
    margin-top: 28px;
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 11px;
    color: #888;
    border-top: 1px solid #e5e7eb;
    padding-top: 12px;
  }
  .dica-impressao {
    font-family: system-ui, -apple-system, sans-serif;
    background: #fef3c7;
    color: #78350f;
    border: 1px solid #f59e0b;
    padding: 10px 14px;
    border-radius: 10px;
    font-size: 13px;
    text-align: center;
    margin-bottom: 16px;
  }
  @media print {
    .dica-impressao { display: none; }
  }
`

export default function Admin() {
  const [sessao, setSessao] = useState(undefined)
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => setSessao(s))
    return () => data.subscription.unsubscribe()
  }, [])
  if (sessao === undefined) return <p className="p-6 text-center">Carregando…</p>
  return sessao ? <Painel /> : <Login />
}

function Login() {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [entrando, setEntrando] = useState(false)

  async function entrar(e) {
    e.preventDefault()
    setEntrando(true)
    setErro('')
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha })
    setEntrando(false)
    if (error) setErro('Não foi possível entrar. Confira o e-mail e a senha.')
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form
        onSubmit={entrar}
        className="w-full max-w-sm space-y-4 rounded-3xl border border-ouro/30 bg-black/30 p-8 shadow-2xl backdrop-blur"
      >
        <div className="text-center">
          <p className="text-4xl">🎄</p>
          <h1 className="font-titulo text-4xl text-ouro">Painel Admin</h1>
          <p className="text-sm text-neve/80">Controle remoto da TV</p>
        </div>
        <input
          className="campo"
          type="email"
          required
          placeholder="E-mail"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          className="campo"
          type="password"
          required
          placeholder="Senha"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
        />
        {erro && (
          <p role="alert" className="rounded-xl bg-baga/80 p-2 text-center text-sm">
            {erro}
          </p>
        )}
        <button disabled={entrando} className="botao w-full justify-center bg-baga text-neve">
          {entrando ? 'Entrando…' : 'Entrar no Painel'}
        </button>
      </form>
    </main>
  )
}

function Painel() {
  const participantes = useAoVivo('participantes', buscarParticipantes) || []
  const todasMensagens = useAoVivo('cartas', buscarCartas) || []
  const estadosTv = useAoVivo('tv_estado', buscarEstadoTv) || []
  const estadoTv = estadosTv[0] || {
    tela: 'espera',
    carta_id: null,
    aba: 'carta',
    musica_ligada: false,
    volume: 0.25,
    sininho_tick: 0,
  }

  // Estado local instantâneo + canal rápido para o áudio (sem delay)
  const [musicaLocal, setMusicaLocal] = useState(estadoTv.musica_ligada)
  const [volumeLocal, setVolumeLocal] = useState(Number(estadoTv.volume ?? 0.25))
  const canalRapido = useRef(null)
  const timerVolume = useRef(null)

  useEffect(() => {
    setMusicaLocal(estadoTv.musica_ligada)
  }, [estadoTv.musica_ligada])

  useEffect(() => {
    setVolumeLocal(Number(estadoTv.volume ?? 0.25))
  }, [estadoTv.volume])

  useEffect(() => {
    const canal = supabase.channel('tv-controle-rapido').subscribe()
    canalRapido.current = canal
    return () => {
      clearTimeout(timerVolume.current)
      supabase.removeChannel(canal)
    }
  }, [])

  function enviarAudioRapido(ligada, vol) {
    const volNum = Math.max(0, Math.min(1, Number(vol)))
    setMusicaLocal(ligada)
    setVolumeLocal(volNum)

    canalRapido.current?.send({
      type: 'broadcast',
      event: 'audio',
      payload: {
        musica_ligada: ligada,
        volume: volNum,
        tela: estadoTv.tela,
      },
    })

    clearTimeout(timerVolume.current)
    timerVolume.current = setTimeout(() => {
      comandoTv({ musica_ligada: ligada, volume: volNum })
    }, 150)
  }

  function pularMusica() {
    canalRapido.current?.send({
      type: 'broadcast',
      event: 'proxima_musica',
      payload: {},
    })
  }

  function tocarSomNaTv(tipo) {
    canalRapido.current?.send({
      type: 'broadcast',
      event: 'som',
      payload: { tipo },
    })
  }

  function classeModeloPdf(c) {
    if (c.tipo === 'resenha') return 'modelo-resenha'
    const m = String(c.modelo || 'classico').toLowerCase()
    if (['classico', 'dourado', 'estrela', 'verde', 'pinheiro', 'neve', 'azul'].includes(m)) {
      return `modelo-${m}`
    }
    return 'modelo-classico'
  }

  function renderCartaPdf(c, paraNome) {
    const ehRes = c.tipo === 'resenha'
    const de = ehRes
      ? auditoriaAberta && c.autor_real
        ? `${c.autor_real} (Resenha)`
        : 'Anônimo (Resenha)'
      : c.remetente ||
        (auditoriaAberta && c.autor_real
          ? `${c.autor_real} (enviado anônimo)`
          : 'Com carinho (Anônimo)')

    const seloTexto = ehRes
      ? `🔥 ${escaparHtml(c.categoria || 'Resenha')}`
      : '💌 Cartinha de Natal'

    const fotoHtml = c.foto_url
      ? `<div class="foto-carta-wrap"><img class="foto-carta" src="${escaparHtml(c.foto_url)}" alt="Foto anexada" /></div>`
      : ''

    return `
      <article class="carta-frame ${classeModeloPdf(c)}">
        <div class="carta-interna">
          <div class="topo-carta">
            <span class="selo">${seloTexto}</span>
            <span class="para">Para: ${escaparHtml(paraNome)}</span>
          </div>
          ${fotoHtml}
          <p class="msg">${escaparHtml(c.mensagem).replace(/\n/g, '<br>')}</p>
          <div class="de">De: <b>${escaparHtml(de)}</b></div>
        </div>
      </article>
    `
  }

  function exportarAlbumNatal() {
    if (!todasMensagens.length) {
      setAviso('Ainda não há mensagens para gerar o Álbum.')
      return
    }
    const porPessoa = {}
    for (const c of todasMensagens) {
      const pessoa = nomeDe(c.participantes) || 'Sem destinatário'
      if (!porPessoa[pessoa]) porPessoa[pessoa] = []
      porPessoa[pessoa].push(c)
    }

    const secoes = Object.entries(porPessoa)
      .sort(([a], [b]) => a.localeCompare(b, 'pt-BR'))
      .map(([pessoa, lista]) => {
        const cards = lista.map((c) => renderCartaPdf(c, pessoa)).join('')
        return `<section><h2 class="secao-titulo">🎁 ${escaparHtml(pessoa)} (${lista.length})</h2>${cards}</section>`
      })
      .join('')

    const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>Álbum do Natal 2026</title>
<style>${ESTILOS_PDF}</style>
</head>
<body>
  <div class="dica-impressao">
    Dica: Na janela de impressão, escolha <b>Salvar como PDF</b> e marque <b>Gráficos de segundo plano</b> para manter as cores das molduras!
  </div>
  <header class="capa">
    <p class="icone">🎄</p>
    <h1>Álbum do Correio de Natal 2026</h1>
    <p class="sub">${todasMensagens.length} mensagens trocadas pela família</p>
  </header>
  ${secoes}
  <footer class="rodape">Gerado pelo Correio Elegante de Natal 2026</footer>
  <script>
    window.onload = () => setTimeout(() => window.print(), 600);
  </script>
</body>
</html>`

    const janela = window.open('', '_blank')
    if (!janela) {
      setErro('Permita pop-ups no navegador para abrir o PDF.')
      return
    }
    janela.document.open()
    janela.document.write(html)
    janela.document.close()
  }

  function exportarAlbumIndividual(pessoa) {
    if (!pessoa) return
    const msgs = todasMensagens.filter(
      (c) => String(c.destinatario_id) === String(pessoa.id)
    )

    if (!msgs.length) {
      setAviso(`${nomeDe(pessoa)} ainda não recebeu nenhuma mensagem.`)
      return
    }

    const cartinhas = msgs.filter((c) => c.tipo !== 'resenha')
    const resenhas = msgs.filter((c) => c.tipo === 'resenha')
    const nomePessoa = nomeDe(pessoa)

    const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>Mensagens de ${escaparHtml(nomePessoa)} - Natal 2026</title>
<style>${ESTILOS_PDF}</style>
</head>
<body>
  <div class="dica-impressao">
    Dica: Na janela de impressão, escolha <b>Salvar como PDF</b> e marque <b>Gráficos de segundo plano</b> para manter as cores das molduras!
  </div>
  <header class="capa">
    <p class="icone">🎄</p>
    <h1>Correio de Natal 2026</h1>
    <p class="sub">Mensagens enviadas para <b>${escaparHtml(nomePessoa)}</b> • Total: ${msgs.length}</p>
  </header>
  ${
    cartinhas.length
      ? `<section><h2 class="secao-titulo">💌 Cartinhas (${cartinhas.length})</h2>${cartinhas
          .map((c) => renderCartaPdf(c, nomePessoa))
          .join('')}</section>`
      : ''
  }
  ${
    resenhas.length
      ? `<section><h2 class="secao-titulo resenha">🔥 Resenhas (${resenhas.length})</h2>${resenhas
          .map((c) => renderCartaPdf(c, nomePessoa))
          .join('')}</section>`
      : ''
  }
  <footer class="rodape">Gerado pelo Correio Elegante de Natal 2026</footer>
  <script>
    window.onload = () => setTimeout(() => window.print(), 600);
  </script>
</body>
</html>`

    const janela = window.open('', '_blank')
    if (!janela) {
      setErro('Permita pop-ups no navegador para abrir o PDF.')
      return
    }
    janela.document.open()
    janela.document.write(html)
    janela.document.close()
  }

  // Aba ativa: 'carta' | 'resenha' | 'escrever'
  const [aba, setAba] = useState('carta')
  const cartas = useMemo(
    () =>
      todasMensagens.filter((c) =>
        aba === 'resenha' ? c.tipo === 'resenha' : c.tipo !== 'resenha'
      ),
    [todasMensagens, aba]
  )

  const [mensagensVisiveis, setMensagensVisiveis] = useState({})
  function alternarVisibilidade(id) {
    setMensagensVisiveis((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const [auditoriaAberta, setAuditoriaAberta] = useState(false)
  const [modalSenha, setModalSenha] = useState(false)
  const [senhaDigitada, setSenhaDigitada] = useState('')
  const [erroSenha, setErroSenha] = useState('')

  const [nome, setNome] = useState('')
  const [apelido, setApelido] = useState('')
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [filtro, setFiltro] = useState('todas')
  const [pessoaSelecionadaId, setPessoaSelecionadaId] = useState(null)

  const [editandoId, setEditandoId] = useState(null)
  const [editNome, setEditNome] = useState('')
  const [editApelido, setEditApelido] = useState('')

  const [mostrandoImportar, setMostrandoImportar] = useState(false)
  const [textoImportar, setTextoImportar] = useState('')

  useEffect(() => {
    if (!aviso) return
    const timer = setTimeout(() => setAviso(''), 4000)
    return () => clearTimeout(timer)
  }, [aviso])

  const contagemPorPessoa = useMemo(() => {
    const mapa = {}
    for (const c of cartas) {
      mapa[c.destinatario_id] = (mapa[c.destinatario_id] || 0) + 1
    }
    return mapa
  }, [cartas])

  const totalCartasSerias = useMemo(
    () => todasMensagens.filter((c) => c.tipo !== 'resenha').length,
    [todasMensagens]
  )
  const totalResenhas = useMemo(
    () => todasMensagens.filter((c) => c.tipo === 'resenha').length,
    [todasMensagens]
  )

  const pessoaSelecionada = participantes.find((p) => p.id === pessoaSelecionadaId) || null
  const cartasDaPessoa = pessoaSelecionadaId
    ? cartas.filter((c) => c.destinatario_id === pessoaSelecionadaId)
    : cartas

  const proximaGlobal = cartas.find((c) => !c.exibida && c.aprovada) || cartas.find((c) => !c.exibida)
  const totalPendentes = cartas.filter((c) => !c.exibida).length

  async function executar(operacao) {
    const { error } = await operacao
    setErro(error ? `Falhou: ${error.message}` : '')
    return !error
  }

  const comandoTv = (patch) =>
    executar(
      supabase
        .from('tv_estado')
        .update({ ...patch, atualizado_em: new Date().toISOString() })
        .eq('id', 1)
    )

  async function mandarParaTv(carta) {
    if (!carta) return
    await executar(supabase.from('cartas').update({ aprovada: true, exibida: true }).eq('id', carta.id))
    await comandoTv({
      tela: 'carta',
      carta_id: carta.id,
      aba: carta.tipo === 'resenha' ? 'resenha' : 'carta',
    })
  }

  function clicarAuditoria() {
    if (auditoriaAberta) {
      setAuditoriaAberta(false)
      setAviso('Modo auditoria trancado.')
    } else {
      setSenhaDigitada('')
      setErroSenha('')
      setModalSenha(true)
    }
  }

  function confirmarSenhaAuditoria(e) {
    e.preventDefault()
    if (senhaDigitada === SENHA_AUDITORIA) {
      setAuditoriaAberta(true)
      setModalSenha(false)
      setSenhaDigitada('')
      setErroSenha('')
      setAviso('Modo auditoria desbloqueado.')
    } else {
      setErroSenha('Senha incorreta.')
    }
  }

  async function adicionar(e) {
    e.preventDefault()
    setErro('')
    setAviso('')
    const nomeLimpo = nome.trim()
    const apelidoLimpo = apelido.trim()
    if (!nomeLimpo) return

    const existe = participantes.some((p) => normalizar(p.nome) === normalizar(nomeLimpo))
    if (existe) {
      setErro(`Já existe um participante chamado "${nomeLimpo}". Use um apelido ou sobrenome para diferenciar.`)
      return
    }

    const ok = await executar(
      supabase.from('participantes').insert({ nome: nomeLimpo, apelido: apelidoLimpo || null })
    )
    if (ok) {
      setNome('')
      setApelido('')
    }
  }

  async function salvarEdicao(id) {
    const nomeLimpo = editNome.trim()
    if (!nomeLimpo) return
    const duplicado = participantes.some(
      (p) => p.id !== id && normalizar(p.nome) === normalizar(nomeLimpo)
    )
    if (duplicado) {
      setErro(`Já existe outro participante chamado "${nomeLimpo}".`)
      return
    }
    const ok = await executar(
      supabase
        .from('participantes')
        .update({ nome: nomeLimpo, apelido: editApelido.trim() || null })
        .eq('id', id)
    )
    if (ok) setEditandoId(null)
  }

  async function importarLista() {
    setErro('')
    setAviso('')
    const linhas = textoImportar
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)

    if (!linhas.length) {
      setErro('Cole pelo menos um nome (um por linha).')
      return
    }

    const existentes = new Set(participantes.map((p) => normalizar(p.nome)))
    const novos = []
    for (const linha of linhas) {
      const chave = normalizar(linha)
      if (!existentes.has(chave)) {
        existentes.add(chave)
        novos.push({ nome: linha.slice(0, 40), apelido: null })
      }
    }

    if (!novos.length) {
      setAviso('Todos os nomes da lista já estavam cadastrados.')
      setMostrandoImportar(false)
      setTextoImportar('')
      return
    }

    const ok = await executar(supabase.from('participantes').insert(novos))
    if (ok) {
      setAviso(`${novos.length} ${novos.length === 1 ? 'participante importado' : 'participantes importados'}!`)
      setTextoImportar('')
      setMostrandoImportar(false)
    }
  }

  function exportarLista() {
    if (!participantes.length) return
    const texto = participantes.map((p) => nomeDe(p)).join('\n')
    navigator.clipboard
      .writeText(texto)
      .then(() => {
        setAviso('Lista de participantes copiada! Pode colar onde quiser.')
      })
      .catch(() => {
        setErro('Não foi possível copiar automaticamente.')
      })
  }

  async function zerarExibidas() {
    if (!window.confirm('Marcar TODAS as cartinhas como "Novas" (não exibidas) novamente?')) return
    const ok = await executar(supabase.from('cartas').update({ exibida: false }).not('id', 'is', null))
    if (ok) setAviso('Todas as cartinhas voltaram para "Novas".')
  }

  async function apagarTodasCartas() {
    if (!window.confirm('ATENÇÃO: Isso vai apagar TODAS as cartinhas e resenhas. Continuar?')) return
    if (!window.confirm('Tem certeza absoluta? Essa ação não pode ser desfeita.')) return
    const ok = await executar(supabase.from('cartas').delete().not('id', 'is', null))
    if (ok) {
      comandoTv({ tela: 'espera', carta_id: null })
      setAviso('Tudo foi apagado.')
    }
  }

  const cartasFiltradas = cartasDaPessoa.filter((c) => {
    if (filtro === 'pendentes') return !c.exibida
    if (filtro === 'exibidas') return c.exibida
    return true
  })

  return (
    <main className="mx-auto grid max-w-6xl gap-6 overflow-x-hidden p-4 md:grid-cols-[minmax(280px,1fr)_2fr]">
      <header className="space-y-3 md:col-span-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="mr-auto font-titulo text-3xl text-ouro sm:text-4xl">Controle da TV</h1>
          <button
            onClick={() => comandoTv({ tela: 'espera', carta_id: null })}
            className={`botao px-3 py-1.5 text-sm ${
              estadoTv.tela === 'espera' ? 'bg-emerald-700 text-white' : 'bg-white/15'
            }`}
          >
            <Tv size={16} /> Espera
          </button>
          <button
            onClick={() => comandoTv({ tela: 'qr', carta_id: null })}
            className={`botao px-3 py-1.5 text-sm ${
              estadoTv.tela === 'qr' ? 'bg-baga text-neve ring-2 ring-ouro' : 'bg-baga text-neve'
            }`}
          >
            <QrCode size={16} /> QR Code
          </button>
          <button
            onClick={() => comandoTv({ tela: 'ranking', aba: aba === 'resenha' ? 'resenha' : 'carta' })}
            className={`botao px-3 py-1.5 text-sm ${
              estadoTv.tela === 'ranking' ? 'bg-amber-500 text-noite' : 'bg-amber-600 text-neve'
            }`}
          >
            <Trophy size={16} /> Pódio
          </button>
          <button
            onClick={() => mandarParaTv(proximaGlobal)}
            disabled={!proximaGlobal}
            className="botao bg-ouro px-3 py-1.5 text-sm text-noite disabled:opacity-40"
          >
            <SkipForward size={16} /> Próxima na TV {totalPendentes > 0 ? `(${totalPendentes})` : ''}
          </button>
          <button
            onClick={exportarAlbumNatal}
            title="Baixar Álbum do Natal (PDF)"
            className="botao bg-white/15 px-3 py-1.5 text-sm"
          >
            <BookOpen size={16} /> Álbum
          </button>
          <button
            onClick={clicarAuditoria}
            title="Modo auditoria (senha)"
            className={`botao px-2.5 py-1.5 text-sm ${
              auditoriaAberta ? 'bg-amber-500 text-noite' : 'bg-white/10 text-neve/60'
            }`}
          >
            {auditoriaAberta ? <Unlock size={16} /> : <Lock size={16} />}
          </button>
          <button onClick={() => supabase.auth.signOut()} className="botao bg-white/10 px-3 py-1.5 text-sm">
            <LogOut size={16} /> Sair
          </button>
        </div>

        {/* Barra de mídia + Soundboard + Abas */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl bg-white/10 px-2.5 py-1">
            <button
              onClick={() => enviarAudioRapido(!musicaLocal, volumeLocal)}
              className={`botao px-2.5 py-1 text-xs ${
                musicaLocal ? 'bg-emerald-700' : 'bg-white/15'
              }`}
            >
              <Music size={15} /> Música na TV
            </button>
            <button
              type="button"
              onClick={pularMusica}
              title="Pular para a próxima música na TV"
              className="botao bg-white/15 px-2 py-1 text-xs hover:bg-white/25"
            >
              <SkipForward size={14} /> Próxima
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={volumeLocal}
              onChange={(e) => enviarAudioRapido(musicaLocal, Number(e.target.value))}
              aria-label="Volume da música na TV"
              className="h-1.5 w-16 cursor-pointer accent-ouro sm:w-20"
            />
            <span className="w-8 text-right text-xs font-bold tabular-nums">
              {Math.round(volumeLocal * 100)}%
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => tocarSomNaTv('sininho')}
              className="botao bg-white/15 px-2.5 py-1.5 text-xs"
              title="Tocar sininho na TV"
            >
              <Bell size={14} /> Sininho
            </button>
            <button
              onClick={() => tocarSomNaTv('tambores')}
              className="botao bg-white/15 px-2.5 py-1.5 text-xs"
              title="Rufar tambores na TV"
            >
              🥁 Tambores
            </button>
            <button
              onClick={() => tocarSomNaTv('aplausos')}
              className="botao bg-white/15 px-2.5 py-1.5 text-xs"
              title="Tocar aplausos na TV"
            >
              👏 Aplausos
            </button>
            <button
              onClick={() => tocarSomNaTv('buzina')}
              className="botao bg-purple-700/70 px-2.5 py-1.5 text-xs"
              title="Buzina da zoeira na TV"
            >
              📣 Buzina
            </button>
          </div>

          <div className="ml-auto flex gap-1.5 rounded-xl bg-black/25 p-1">
            <button
              onClick={() => {
                setAba('carta')
                setPessoaSelecionadaId(null)
              }}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                aba === 'carta' ? 'bg-baga text-neve' : 'text-neve/70 hover:text-neve'
              }`}
            >
              <Mail size={14} /> Cartinhas ({totalCartasSerias})
            </button>
            <button
              onClick={() => {
                setAba('resenha')
                setPessoaSelecionadaId(null)
              }}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                aba === 'resenha' ? 'bg-amber-400 text-[#1b1628]' : 'text-neve/70 hover:text-neve'
              }`}
            >
              <Flame size={14} /> Resenhas ({totalResenhas})
            </button>
            <button
              onClick={() => setAba('escrever')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                aba === 'escrever' ? 'bg-ouro text-noite' : 'text-neve/70 hover:text-neve'
              }`}
            >
              <PenLine size={14} /> Escrever
            </button>
          </div>
        </div>

        {erro && (
          <p role="alert" className="w-full rounded-xl bg-baga p-3">
            {erro}
          </p>
        )}
        {aviso && <p className="w-full rounded-xl bg-emerald-800 p-3 text-sm">{aviso}</p>}
      </header>

      {aba === 'escrever' ? (
        <section className="md:col-span-2">
          <AbaEscreverAdmin
            participantes={participantes}
            aoEnviar={(msg) => setAviso(msg)}
          />
        </section>
      ) : (
        <>
          {/* Participantes */}
          <section className="min-w-0 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Participantes ({participantes.length})</h2>
              {pessoaSelecionadaId && (
                <button
                  onClick={() => setPessoaSelecionadaId(null)}
                  className="text-xs font-bold text-ouro underline"
                >
                  Ver todos
                </button>
              )}
            </div>

            <form onSubmit={adicionar} className="space-y-2 rounded-2xl bg-white/5 p-3">
              <input
                className="campo"
                placeholder="Nome"
                maxLength={40}
                value={nome}
                onChange={(e) => setNome(e.target.value)}
              />
              <input
                className="campo"
                placeholder="Apelido (opcional)"
                maxLength={30}
                value={apelido}
                onChange={(e) => setApelido(e.target.value)}
              />
              <button className="botao w-full justify-center bg-baga text-neve">
                <Plus size={18} /> Adicionar Participante
              </button>
            </form>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMostrandoImportar((v) => !v)}
                className="botao flex-1 justify-center bg-white/10 py-1.5 text-xs"
              >
                <Upload size={14} /> Importar lista
              </button>
              <button
                type="button"
                onClick={exportarLista}
                disabled={!participantes.length}
                className="botao flex-1 justify-center bg-white/10 py-1.5 text-xs disabled:opacity-40"
              >
                <Download size={14} /> Exportar lista
              </button>
            </div>

            {mostrandoImportar && (
              <div className="space-y-2 rounded-2xl bg-white/10 p-3">
                <textarea
                  className="campo min-h-[110px] text-sm"
                  placeholder={'Cole um nome por linha:\nAna\nCarlos\nTia Maria'}
                  value={textoImportar}
                  onChange={(e) => setTextoImportar(e.target.value)}
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={importarLista}
                    className="botao flex-1 justify-center bg-emerald-700 py-1.5 text-xs text-white"
                  >
                    <Check size={14} /> Adicionar todos
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMostrandoImportar(false)
                      setTextoImportar('')
                    }}
                    className="botao bg-white/10 py-1.5 text-xs"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}

            <div className="max-h-[60vh] space-y-2 overflow-y-auto pr-1">
              {participantes.map((p) => {
                const qtd = contagemPorPessoa[p.id] || 0
                const ativo = pessoaSelecionadaId === p.id
                const editando = editandoId === p.id

                if (editando) {
                  return (
                    <div key={p.id} className="space-y-2 rounded-xl bg-white/15 p-3">
                      <input
                        className="campo"
                        placeholder="Nome"
                        maxLength={40}
                        value={editNome}
                        onChange={(e) => setEditNome(e.target.value)}
                      />
                      <input
                        className="campo"
                        placeholder="Apelido (opcional)"
                        maxLength={30}
                        value={editApelido}
                        onChange={(e) => setEditApelido(e.target.value)}
                      />
                      <div className="flex gap-2">
                        <button onClick={() => salvarEdicao(p.id)} className="botao flex-1 justify-center bg-emerald-700 text-white">
                          <Check size={16} /> Salvar
                        </button>
                        <button onClick={() => setEditandoId(null)} className="botao bg-white/10">
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )
                }

                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between rounded-xl transition ${
                      ativo ? 'bg-ouro text-noite shadow-lg' : 'bg-white/10 hover:bg-white/15'
                    }`}
                  >
                    <button
                      onClick={() => setPessoaSelecionadaId(ativo ? null : p.id)}
                      className="flex min-w-0 flex-1 items-center justify-between gap-2 px-4 py-2.5 text-left"
                    >
                      <span className="truncate font-bold">{nomeDe(p)}</span>
                      <span
                        className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                          ativo
                            ? 'bg-noite text-ouro'
                            : qtd > 0
                            ? 'bg-ouro text-noite'
                            : 'bg-white/10 text-neve/50'
                        }`}
                      >
                        {aba === 'resenha' ? <Flame size={12} /> : <Mail size={12} />} {qtd}
                      </span>
                    </button>
                    <button
                      aria-label={`Editar ${p.nome}`}
                      title="Editar nome"
                      className="shrink-0 p-2 opacity-60 hover:opacity-100"
                      onClick={() => {
                        setEditandoId(p.id)
                        setEditNome(p.nome)
                        setEditApelido(p.apelido || '')
                      }}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      aria-label={`Remover ${p.nome}`}
                      title="Remover"
                      className="shrink-0 p-2 pr-3 opacity-60 hover:opacity-100"
                      onClick={() => {
                        if (
                          window.confirm(
                            `Remover ${p.nome}? As cartas para essa pessoa também serão apagadas.`
                          )
                        ) {
                          if (pessoaSelecionadaId === p.id) setPessoaSelecionadaId(null)
                          executar(supabase.from('participantes').delete().eq('id', p.id))
                        }
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                )
              })}
            </div>
          </section>

          {/* Fila de cartas / resenhas */}
          <section className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold">
                  {pessoaSelecionada
                    ? `${aba === 'resenha' ? 'Resenhas' : 'Cartas'} para ${nomeDe(pessoaSelecionada)} (${cartasDaPessoa.length})`
                    : `${aba === 'resenha' ? 'Todas as resenhas' : 'Todas as cartinhas'} (${cartas.length})`}
                </h2>
                {pessoaSelecionada && (
                  <button
                    type="button"
                    onClick={() => exportarAlbumIndividual(pessoaSelecionada)}
                    className="botao bg-ouro px-3 py-1 text-xs font-extrabold text-noite"
                  >
                    <Download size={14} /> PDF de {nomeDe(pessoaSelecionada)}
                  </button>
                )}
              </div>

              <div className="flex gap-1 text-sm">
                <button
                  onClick={() => setFiltro('todas')}
                  className={`rounded-full px-3 py-1 ${
                    filtro === 'todas' ? 'bg-ouro font-bold text-noite' : 'bg-white/10'
                  }`}
                >
                  Todas
                </button>
                <button
                  onClick={() => setFiltro('pendentes')}
                  className={`rounded-full px-3 py-1 ${
                    filtro === 'pendentes' ? 'bg-ouro font-bold text-noite' : 'bg-white/10'
                  }`}
                >
                  Novas
                </button>
                <button
                  onClick={() => setFiltro('exibidas')}
                  className={`rounded-full px-3 py-1 ${
                    filtro === 'exibidas' ? 'bg-ouro font-bold text-noite' : 'bg-white/10'
                  }`}
                >
                  Exibidas
                </button>
              </div>
            </div>

            {cartas.length > 0 && (
              <div className="flex flex-wrap justify-end gap-2 text-xs">
                <button onClick={zerarExibidas} className="botao bg-white/10 py-1.5 text-xs">
                  <RotateCcw size={14} /> Marcar todas como novas
                </button>
                <button onClick={apagarTodasCartas} className="botao bg-red-900/60 py-1.5 text-xs text-red-100">
                  <Trash2 size={14} /> Apagar tudo
                </button>
              </div>
            )}

            {!cartasFiltradas.length && (
              <div className="rounded-2xl bg-white/5 p-8 text-center text-neve/70">
                Nada por aqui ainda nesta aba. Clique em <strong>QR Code</strong> para o pessoal enviar!
              </div>
            )}

            {cartasFiltradas.map((c) => {
              const visivel = !!mensagensVisiveis[c.id]
              const naTv = estadoTv.tela === 'carta' && String(estadoTv.carta_id) === String(c.id)

              return (
                <article
                  key={c.id}
                  className={`min-w-0 space-y-2 overflow-hidden rounded-2xl bg-neve p-4 text-noite shadow-lg transition ${
                    naTv ? 'ring-4 ring-emerald-500' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold">
                      Para {nomeDe(c.participantes)}, de{' '}
                      {c.tipo === 'resenha'
                        ? 'Anônimo (Resenha)'
                        : c.remetente || 'Com carinho (Anônimo)'}
                    </p>
                    <div className="flex items-center gap-1.5">
                      {naTv && (
                        <span className="flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-extrabold text-white">
                          <span className="h-2 w-2 animate-pulse rounded-full bg-white" /> NA TV
                        </span>
                      )}
                      {c.foto_url && (
                        <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-bold text-sky-800">
                          📸 Foto
                        </span>
                      )}
                      {c.categoria && (
                        <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-xs font-bold text-purple-800">
                          {c.categoria}
                        </span>
                      )}
                      <span
                        className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                          c.exibida
                            ? 'bg-stone-200 text-stone-700'
                            : c.aprovada
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {c.exibida ? 'Já exibida' : c.aprovada ? 'Aprovada' : 'Nova'}
                      </span>
                    </div>
                  </div>

                  {auditoriaAberta && (
                    <p className="inline-block rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900">
                      🔒 Autor real: {c.autor_real || 'Não registrado (envio antigo)'}
                    </p>
                  )}

                  {visivel ? (
                    <div className="space-y-3 rounded-xl bg-stone-100 p-3 text-noite">
                      {c.foto_url && (
                        <div className="flex justify-center">
                          <img
                            src={c.foto_url}
                            alt="Foto anexada"
                            className="max-h-60 rounded-xl border-2 border-white object-contain shadow-md"
                          />
                        </div>
                      )}
                      <p className="whitespace-pre-wrap break-all">{c.mensagem}</p>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => alternarVisibilidade(c.id)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 bg-stone-100 py-3 text-sm font-semibold text-stone-500 transition hover:bg-stone-200 hover:text-stone-700"
                    >
                      <EyeOff size={18} /> Mensagem oculta — clique no olho para ver
                    </button>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => alternarVisibilidade(c.id)}
                      title={visivel ? 'Ocultar mensagem' : 'Ver mensagem'}
                      className="botao bg-stone-200 text-noite"
                    >
                      {visivel ? <EyeOff size={18} /> : <Eye size={18} />}
                      {visivel ? 'Ocultar' : 'Ver'}
                    </button>
                    {!c.aprovada && (
                      <button
                        className="botao bg-emerald-700 text-white"
                        onClick={() => executar(supabase.from('cartas').update({ aprovada: true }).eq('id', c.id))}
                      >
                        <Check size={18} /> Aprovar
                      </button>
                    )}
                    <button className="botao bg-noite text-neve" onClick={() => mandarParaTv(c)}>
                      <Sparkles size={18} /> {naTv ? 'Reexibir na TV' : 'Mandar para TV'}
                    </button>
                    <button
                      className="botao bg-stone-200 text-noite"
                      onClick={() =>
                        window.confirm('Excluir este item?') &&
                        executar(supabase.from('cartas').delete().eq('id', c.id))
                      }
                    >
                      <Trash2 size={18} /> Excluir
                    </button>
                  </div>
                </article>
              )
            })}
          </section>
        </>
      )}

      {modalSenha && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <form
            onSubmit={confirmarSenhaAuditoria}
            className="w-full max-w-xs space-y-4 rounded-2xl bg-neve p-6 text-center text-noite shadow-2xl"
          >
            <h3 className="text-lg font-extrabold">Senha de Auditoria</h3>
            <input
              type="password"
              autoFocus
              className="campo text-center"
              placeholder="Digite a senha"
              value={senhaDigitada}
              onChange={(e) => setSenhaDigitada(e.target.value)}
            />
            {erroSenha && <p className="text-xs font-bold text-red-700">{erroSenha}</p>}
            <div className="flex gap-2">
              <button type="submit" className="botao flex-1 justify-center bg-noite text-neve">
                Desbloquear
              </button>
              <button
                type="button"
                onClick={() => setModalSenha(false)}
                className="botao bg-stone-200 text-noite"
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  )
}

function AbaEscreverAdmin({ participantes, aoEnviar }) {
  const [tipo, setTipo] = useState('carta')
  const [categoria, setCategoria] = useState(CATEGORIAS_RESENHA[0])
  const [paraId, setParaId] = useState('')
  const [modelo, setModelo] = useState('classico')
  const [mensagem, setMensagem] = useState('')
  const [anonimo, setAnonimo] = useState(false)
  const [remetente, setRemetente] = useState(
    () => localStorage.getItem('correio_natal_meu_nome') || 'Organizador'
  )
  const [fotoArquivo, setFotoArquivo] = useState(null)
  const [fotoPreview, setFotoPreview] = useState(null)
  const [erroFoto, setErroFoto] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    return () => {
      if (fotoPreview) URL.revokeObjectURL(fotoPreview)
    }
  }, [fotoPreview])

  function selecionarFoto(e) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setErroFoto('Escolha um arquivo de imagem válido (JPG, PNG, etc.).')
      return
    }
    setErroFoto('')
    if (fotoPreview) URL.revokeObjectURL(fotoPreview)
    setFotoArquivo(file)
    setFotoPreview(URL.createObjectURL(file))
    e.target.value = ''
  }

  function removerFoto() {
    if (fotoPreview) URL.revokeObjectURL(fotoPreview)
    setFotoArquivo(null)
    setFotoPreview(null)
    setErroFoto('')
  }

  const ehResenha = tipo === 'resenha'
  const destino = participantes.find((p) => String(p.id) === String(paraId))

  async function enviar(e) {
    e.preventDefault()
    if (!destino || !mensagem.trim()) return
    setEnviando(true)
    setErroFoto('')

    let foto_url = null
    if (fotoArquivo) {
      try {
        foto_url = await enviarFotoParaSupabase(fotoArquivo)
      } catch (err) {
        setErroFoto(err?.message || 'Não foi possível enviar a foto agora.')
        setEnviando(false)
        return
      }
    }

    const { error } = await supabase.from('cartas').insert({
      destinatario_id: destino.id,
      remetente: ehResenha || anonimo ? null : remetente.trim() || 'Organizador',
      mensagem: mensagem.trim(),
      modelo: ehResenha ? 'resenha' : modelo,
      tipo,
      categoria: ehResenha ? categoria : null,
      autor_real: remetente.trim() || 'Admin',
      foto_url,
    })
    setEnviando(false)
    if (!error) {
      setMensagem('')
      removerFoto()
      aoEnviar(ehResenha ? 'Resenha enviada para a fila!' : 'Cartinha enviada para a fila!')
    }
  }

  const seletorFoto = (
    <div className="space-y-2 pt-1">
      {fotoPreview ? (
        <div className="relative mx-auto w-fit overflow-hidden rounded-2xl border-2 border-ouro bg-black/25 p-1.5 shadow-xl">
          <img
            src={fotoPreview}
            alt="Prévia da foto"
            className="max-h-52 max-w-full rounded-xl object-cover"
          />
          <button
            type="button"
            onClick={removerFoto}
            title="Remover foto"
            aria-label="Remover foto"
            className="absolute right-2.5 top-2.5 rounded-full bg-red-600 p-1.5 text-white shadow-lg transition hover:bg-red-700"
          >
            <X size={16} />
          </button>
        </div>
      ) : (
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-ouro/60 bg-white/10 px-4 py-3 text-sm font-bold text-neve transition hover:bg-white/20">
          <ImagePlus size={18} className="text-ouro" />
          Adicionar foto da galeria (opcional)
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={selecionarFoto}
          />
        </label>
      )}
      {erroFoto && (
        <p role="alert" className="rounded-lg bg-baga p-2 text-center text-xs text-white">
          {erroFoto}
        </p>
      )}
    </div>
  )

  return (
    <form onSubmit={enviar} className="mx-auto max-w-md space-y-4 rounded-3xl bg-white/5 p-5">
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-black/25 p-1">
        <button
          type="button"
          onClick={() => setTipo('carta')}
          className={`flex items-center justify-center gap-2 rounded-xl py-2 text-sm font-extrabold ${
            tipo === 'carta' ? 'bg-baga text-neve' : 'text-neve/70'
          }`}
        >
          <Mail size={16} /> Cartinha
        </button>
        <button
          type="button"
          onClick={() => setTipo('resenha')}
          className={`flex items-center justify-center gap-2 rounded-xl py-2 text-sm font-extrabold ${
            tipo === 'resenha' ? 'bg-amber-400 text-[#1b1628]' : 'text-neve/70'
          }`}
        >
          <Flame size={16} /> Resenha
        </button>
      </div>

      <select className="campo" value={paraId} onChange={(e) => setParaId(e.target.value)} required>
        <option value="">Escolha para quem é…</option>
        {participantes.map((p) => (
          <option key={p.id} value={p.id}>
            {nomeDe(p)}
          </option>
        ))}
      </select>

      {ehResenha ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIAS_RESENHA.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoria(cat)}
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  categoria === cat ? 'bg-amber-400 text-[#1b1628]' : 'bg-white/10 text-neve/80'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <Resenha para={destino?.nome} categoria={categoria}>
            <textarea
              rows={4}
              maxLength={1000}
              required
              value={mensagem}
              onChange={(e) => setMensagem(e.target.value)}
              placeholder="Escreva a resenha…"
              className="w-full resize-none rounded-xl bg-white/90 p-3 text-center text-stone-900"
            />
          </Resenha>
          {seletorFoto}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-4 gap-2">
            {Object.entries(MODELOS).map(([id, m]) => (
              <button
                key={id}
                type="button"
                onClick={() => setModelo(id)}
                className={`rounded-lg border-2 py-2 text-xs font-bold ${m.css.split(' outline')[0]} ${
                  id === modelo ? 'ring-2 ring-ouro' : 'opacity-70'
                }`}
              >
                {m.nome}
              </button>
            ))}
          </div>
          <Carta modelo={modelo} para={destino?.nome} de={anonimo ? 'Com carinho (Anônimo)' : remetente}>
            <textarea
              rows={4}
              maxLength={1000}
              required
              value={mensagem}
              onChange={(e) => setMensagem(e.target.value)}
              placeholder="Escreva sua cartinha…"
              className="w-full resize-none rounded-xl bg-white/85 p-3 text-center text-stone-900"
            />
          </Carta>
          {seletorFoto}
          <label className="flex items-center justify-between rounded-xl bg-white/10 px-4 py-2.5 text-sm font-bold">
            Enviar como anônimo
            <input type="checkbox" checked={anonimo} onChange={(e) => setAnonimo(e.target.checked)} />
          </label>
          {!anonimo && (
            <input
              className="campo"
              placeholder="Seu nome"
              value={remetente}
              onChange={(e) => setRemetente(e.target.value)}
            />
          )}
        </div>
      )}

      <button
        disabled={enviando || !destino || !mensagem.trim()}
        className={`botao w-full justify-center text-lg font-extrabold ${
          ehResenha ? 'bg-amber-400 text-[#1b1628]' : 'bg-ouro text-noite'
        }`}
      >
        <Send size={18} /> {enviando ? 'Enviando…' : 'Enviar'}
      </button>
    </form>
  )
}